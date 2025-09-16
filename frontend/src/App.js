import React, { useState, useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader';
import * as THREE from 'three';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Simple 3D Model Loader Component
function ModelViewer({ modelUrl }) {
    const [model, setModel] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const meshRef = useRef();
    
    // Rotation animation
    useFrame(() => {
        if (meshRef.current) {
            meshRef.current.rotation.y += 0.01;
        }
    });

    useEffect(() => {
        if (!modelUrl) return;
        
        console.log('🚀 Loading 3D model from:', modelUrl);
        setLoading(true);
        setError(null);
        
        const loader = new OBJLoader();
        
        loader.load(
            modelUrl,
            // Success
            (object) => {
                console.log('✅ Model loaded successfully:', object);
                
                // Find the first mesh in the loaded object
                let mesh = null;
                object.traverse((child) => {
                    if (child.isMesh) {
                        mesh = child;
                    }
                });
                
                if (mesh) {
                    console.log('🎯 Found mesh with geometry:', mesh.geometry);
                    console.log('  └─ Vertices:', mesh.geometry.attributes.position.count);
                    
                    // Create a simple material
                    const material = new THREE.MeshPhongMaterial({ 
                        color: 0x00ffff,
                        shininess: 100,
                        transparent: true,
                        opacity: 0.8 
                    });
                    
                    // Create new mesh with our material
                    const newMesh = new THREE.Mesh(mesh.geometry, material);
                    newMesh.scale.set(2, 2, 2); // Scale up the model
                    
                    setModel(newMesh);
                    setLoading(false);
                    console.log('🎉 Model ready for display!');
                } else {
                    console.error('❌ No mesh found in loaded object');
                    setError('No 3D geometry found in file');
                    setLoading(false);
                }
            },
            // Progress
            (progress) => {
                console.log('📊 Loading progress:', (progress.loaded / progress.total) * 100 + '%');
            },
            // Error
            (error) => {
                console.error('❌ Failed to load model:', error);
                setError('Failed to load 3D model: ' + error.message);
                setLoading(false);
            }
        );
    }, [modelUrl]);

    if (loading) {
        return (
            <mesh position={[0, 0, 0]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshPhongMaterial color="yellow" />
            </mesh>
        );
    }

    if (error) {
        return (
            <mesh position={[0, 0, 0]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshPhongMaterial color="red" />
            </mesh>
        );
    }

    if (model) {
        return <primitive ref={meshRef} object={model} />;
    }

    return null;
}

// Test Cube Component (for debugging)
function TestCube() {
    const meshRef = useRef();
    
    useFrame(() => {
        if (meshRef.current) {
            meshRef.current.rotation.x += 0.01;
            meshRef.current.rotation.y += 0.01;
        }
    });

    return (
        <mesh ref={meshRef} position={[0, 0, 0]}>
            <boxGeometry args={[2, 2, 2]} />
            <meshPhongMaterial color={0x00ffff} />
        </mesh>
    );
}

// Main App Component
function App() {
    const [selectedFile, setSelectedFile] = useState(null);
    const [modelUrl, setModelUrl] = useState(null);
    const [uploadStatus, setUploadStatus] = useState('');
    const [showTestCube, setShowTestCube] = useState(true);

    const handleFileSelect = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setSelectedFile(file);
        setUploadStatus('Uploading...');

        try {
            const formData = new FormData();
            formData.append('file', file);

            console.log('🚀 Uploading file:', file.name);
            
            const response = await axios.post(`${API}/upload-model`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });

            console.log('✅ Upload successful:', response.data);
            
            // Construct the model URL
            const fileUrl = `${BACKEND_URL}/api/${response.data.file_path}`;
            console.log('🎯 Model URL:', fileUrl);
            
            setModelUrl(fileUrl);
            setShowTestCube(false);
            setUploadStatus(`✅ Uploaded successfully! Loading 3D model...`);
            
        } catch (error) {
            console.error('❌ Upload failed:', error);
            setUploadStatus(`❌ Upload failed: ${error.response?.data?.detail || error.message}`);
        }
    };

    return (
        <div style={{ width: '100vw', height: '100vh', fontFamily: 'Arial, sans-serif' }}>
            {/* Header */}
            <div style={{ 
                position: 'absolute', 
                top: 0, 
                left: 0, 
                right: 0, 
                zIndex: 100, 
                padding: '20px',
                backgroundColor: 'rgba(0,0,0,0.8)',
                color: 'white'
            }}>
                <h1>🚀 HoloForge - 3D Model Viewer</h1>
                
                <div style={{ marginBottom: '10px' }}>
                    <input 
                        type="file" 
                        accept=".obj,.fbx,.gltf,.glb,.ply"
                        onChange={handleFileSelect}
                        style={{ marginRight: '10px' }}
                    />
                    <button 
                        onClick={() => setShowTestCube(!showTestCube)}
                        style={{ 
                            padding: '5px 10px', 
                            backgroundColor: '#0088ff', 
                            color: 'white', 
                            border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        {showTestCube ? 'Hide Test Cube' : 'Show Test Cube'}
                    </button>
                </div>

                {selectedFile && (
                    <div>
                        <strong>Selected:</strong> {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </div>
                )}

                {uploadStatus && (
                    <div style={{ 
                        color: uploadStatus.includes('❌') ? '#ff4444' : '#44ff44',
                        fontWeight: 'bold'
                    }}>
                        {uploadStatus}
                    </div>
                )}
            </div>

            {/* 3D Canvas */}
            <Canvas
                camera={{ position: [5, 5, 5], fov: 60 }}
                style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
            >
                {/* Lighting */}
                <ambientLight intensity={0.4} />
                <directionalLight position={[10, 10, 5]} intensity={0.8} />
                <pointLight position={[10, 10, 10]} intensity={0.5} />
                
                {/* 3D Content */}
                {showTestCube && <TestCube />}
                {modelUrl && !showTestCube && <ModelViewer modelUrl={modelUrl} />}
                
                {/* Controls */}
                <OrbitControls 
                    enablePan={true}
                    enableZoom={true}
                    enableRotate={true}
                />
            </Canvas>
        </div>
    );
}

export default App;