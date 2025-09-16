import React, { useState, useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader';
import * as THREE from 'three';

// 3D Model Loader Component with specific technical fixes
function Model3D({ modelUrl }) {
    const [model, setModel] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [geometryBounds, setGeometryBounds] = useState(null);
    const meshRef = useRef();
    
    // Rotation animation
    useFrame(() => {
        if (meshRef.current) {
            meshRef.current.rotation.y += 0.01;
        }
    });

    useEffect(() => {
        if (!modelUrl) return;
        
        console.log('🚀 [ModelViewer] Loading 3D model from:', modelUrl);
        setLoading(true);
        setError(null);
        setModel(null);
        
        const loader = new OBJLoader();
        
        loader.load(
            modelUrl,
            // Success callback
            (object) => {
                console.log('✅ [ModelViewer] Model loaded successfully:', object);
                
                // Find the first mesh in the loaded object
                let mesh = null;
                let geometry = null;
                
                object.traverse((child) => {
                    if (child.isMesh && child.geometry) {
                        mesh = child;
                        geometry = child.geometry;
                        return;
                    }
                });
                
                if (mesh && geometry) {
                    console.log('🎯 [ModelViewer] Found mesh with geometry:', geometry);
                    console.log('  └─ Vertices:', geometry.attributes.position.count);
                    
                    // CRITICAL: Geometry bounds checking and logging
                    geometry.computeBoundingBox();
                    const bbox = geometry.boundingBox;
                    console.log('📏 [ModelViewer] Geometry bounds:', bbox);
                    console.log('  └─ Min:', bbox.min);
                    console.log('  └─ Max:', bbox.max);
                    console.log('  └─ Size:', {
                        x: bbox.max.x - bbox.min.x,
                        y: bbox.max.y - bbox.min.y,
                        z: bbox.max.z - bbox.min.z
                    });
                    
                    setGeometryBounds(bbox);
                    
                    // CRITICAL: Automatic model centering and scaling
                    const center = new THREE.Vector3();
                    bbox.getCenter(center);
                    const size = new THREE.Vector3();
                    bbox.getSize(size);
                    
                    // Calculate scale to fit model in viewport (max dimension = 4 units)
                    const maxDimension = Math.max(size.x, size.y, size.z);
                    const targetSize = 4;
                    const scale = maxDimension > 0 ? targetSize / maxDimension : 1;
                    
                    console.log('🎯 [ModelViewer] Centering and scaling:');
                    console.log('  └─ Center offset:', center);
                    console.log('  └─ Original size:', size);
                    console.log('  └─ Scale factor:', scale);
                    
                    // Create a simple cyan material for visibility
                    const material = new THREE.MeshPhongMaterial({ 
                        color: 0x00ffff,
                        shininess: 100,
                        transparent: false,
                        opacity: 1.0,
                        side: THREE.DoubleSide
                    });
                    
                    // Create new mesh with our material and apply centering/scaling
                    const newMesh = new THREE.Mesh(geometry, material);
                    newMesh.scale.set(scale, scale, scale);
                    newMesh.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
                    
                    setModel(newMesh);
                    setLoading(false);
                    console.log('🎉 [ModelViewer] Model ready for display with proper centering and scaling!');
                } else {
                    console.error('❌ [ModelViewer] No mesh found in loaded object');
                    setError('No 3D geometry found in file');
                    setLoading(false);
                }
            },
            // Progress callback
            (progress) => {
                const percent = progress.total > 0 ? (progress.loaded / progress.total) * 100 : 0;
                console.log(`📊 [ModelViewer] Loading progress: ${percent.toFixed(1)}%`);
            },
            // Error callback
            (error) => {
                console.error('❌ [ModelViewer] Failed to load model:', error);
                setError('Failed to load 3D model: ' + error.message);
                setLoading(false);
            }
        );
    }, [modelUrl]);

    // Loading state - yellow cube
    if (loading) {
        return (
            <mesh position={[0, 0, 0]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshPhongMaterial color="#ffff00" />
            </mesh>
        );
    }

    // Error state - red cube
    if (error) {
        return (
            <mesh position={[0, 0, 0]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshPhongMaterial color="#ff0000" />
            </mesh>
        );
    }

    // Loaded model
    if (model) {
        return <primitive ref={meshRef} object={model} />;
    }

    return null;
}

// Test cube for debugging Three.js rendering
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

// Main ModelViewer Component with specific technical fixes
function ModelViewer({ modelUrl, showTestCube = false }) {
    return (
        <div style={{ width: '100%', height: '100%' }}>
            <Canvas
                // CRITICAL: Fix Three.js camera positioning
                camera={{ 
                    position: [0, 0, 10], // Exactly as specified
                    fov: 60,
                    near: 0.1,
                    far: 1000
                }}
                style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
                onCreated={(state) => {
                    console.log('🎬 [ModelViewer] WebGL context created successfully');
                    console.log('  └─ Renderer:', state.gl.getParameter(state.gl.VERSION));
                    console.log('  └─ Camera position:', state.camera.position);
                    state.camera.lookAt(0, 0, 0);
                }}
            >
                {/* CRITICAL: Add proper lighting setup as specified */}
                <ambientLight intensity={0.4} color="#404040" />
                <directionalLight position={[10, 10, 5]} intensity={0.8} color="#ffffff" />
                <directionalLight position={[-10, -10, -5]} intensity={0.3} color="#ffffff" />
                <pointLight position={[5, 5, 5]} intensity={0.5} color="#ffffff" />
                
                {/* 3D Content */}
                {showTestCube ? <TestCube /> : null}
                {modelUrl && !showTestCube ? <Model3D modelUrl={modelUrl} /> : null}
                
                {/* Camera controls */}
                <OrbitControls 
                    enablePan={true}
                    enableZoom={true}
                    enableRotate={true}
                    maxDistance={50}
                    minDistance={2}
                />
            </Canvas>
        </div>
    );
}

export default ModelViewer;