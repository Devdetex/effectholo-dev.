from fastapi import FastAPI, APIRouter, File, UploadFile, HTTPException, BackgroundTasks
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import aiofiles
import shutil
import asyncio
import ffmpeg
import numpy as np
from PIL import Image, ImageDraw
import cv2
import tempfile


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Create uploads directory
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# Create videos directory for generated content
VIDEO_DIR = ROOT_DIR / "videos"
VIDEO_DIR.mkdir(exist_ok=True)

# Define Models

class VideoJob(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    model_id: str
    status: str = "pending"  # pending, processing, completed, failed
    progress: int = 0  # 0-100
    video_path: Optional[str] = None
    error_message: Optional[str] = None
    settings: dict = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

class VideoJobCreate(BaseModel):
    model_id: str
    settings: Optional[dict] = None

# Serve uploaded files through API route (must be after router inclusion)
app.mount("/api/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class ModelUpload(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    filename: str
    file_path: str
    file_size: int
    upload_timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    file_type: str
    processing_status: str = "uploaded"

class HologramSettings(BaseModel):
    glow_intensity: float = Field(default=0.8, ge=0.0, le=2.0)
    scan_speed: float = Field(default=1.0, ge=0.1, le=5.0)
    flicker_rate: float = Field(default=2.0, ge=0.5, le=10.0)

# Helper functions
def prepare_for_mongo(data):
    """Convert datetime objects to ISO strings for MongoDB storage"""
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
    return data

def parse_from_mongo(item):
    """Parse datetime strings from MongoDB back to datetime objects"""
    if isinstance(item, dict):
        for key, value in item.items():
            if key.endswith('timestamp') and isinstance(value, str):
                try:
                    item[key] = datetime.fromisoformat(value)
                except ValueError:
                    pass
    return item

# Routes
@api_router.get("/")
async def root():
    return {"message": "HoloForge API - 3D to Hologram Converter"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    model_dict = prepare_for_mongo(status_obj.dict())
    _ = await db.status_checks.insert_one(model_dict)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**parse_from_mongo(status_check)) for status_check in status_checks]

@api_router.post("/upload-model", response_model=ModelUpload)
async def upload_3d_model(file: UploadFile = File(...)):
    # Validate file type
    allowed_extensions = {'.obj', '.fbx', '.gltf', '.glb', '.ply'}
    file_extension = Path(file.filename).suffix.lower()
    
    if file_extension not in allowed_extensions:
        raise HTTPException(
            status_code=400, 
            detail=f"Unsupported file type. Allowed: {', '.join(allowed_extensions)}"
        )
    
    # Check file size (50MB limit)
    MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB
    content = await file.read()
    file_size = len(content)
    
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / (1024*1024):.0f}MB"
        )
    
    # Generate unique filename
    file_id = str(uuid.uuid4())
    safe_filename = f"{file_id}_{file.filename}"
    file_path = UPLOAD_DIR / safe_filename
    
    # Save file
    try:
        async with aiofiles.open(file_path, 'wb') as f:
            await f.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")
    
    # Create model record
    model_upload = ModelUpload(
        id=file_id,
        filename=file.filename,
        file_path=str(file_path.relative_to(ROOT_DIR)),
        file_size=file_size,
        file_type=file_extension,
        processing_status="uploaded"
    )
    
    # Save to database
    model_dict = prepare_for_mongo(model_upload.dict())
    await db.model_uploads.insert_one(model_dict)
    
    return model_upload

@api_router.get("/models", response_model=List[ModelUpload])
async def get_uploaded_models():
    models = await db.model_uploads.find().to_list(100)
    return [ModelUpload(**parse_from_mongo(model)) for model in models]

@api_router.get("/model/{model_id}", response_model=ModelUpload)
async def get_model(model_id: str):
    model = await db.model_uploads.find_one({"id": model_id})
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return ModelUpload(**parse_from_mongo(model))

@api_router.delete("/model/{model_id}")
async def delete_model(model_id: str):
    model = await db.model_uploads.find_one({"id": model_id})
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    
    # Delete file
    file_path = ROOT_DIR / model["file_path"]
    if file_path.exists():
        file_path.unlink()
    
    # Delete from database
    await db.model_uploads.delete_one({"id": model_id})
    
    return {"message": "Model deleted successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()