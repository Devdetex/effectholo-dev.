import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

function RotatingCube() {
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

function App() {
    return (
        <div style={{ width: '100vw', height: '100vh' }}>
            <div style={{ 
                position: 'absolute', 
                top: '20px', 
                left: '20px', 
                zIndex: 100, 
                color: 'white',
                fontSize: '24px',
                fontWeight: 'bold'
            }}>
                🚀 Three.js Test - Rotating Cube
            </div>
            
            <Canvas
                camera={{ position: [5, 5, 5], fov: 60 }}
                style={{ width: '100%', height: '100%', backgroundColor: '#222' }}
            >
                <ambientLight intensity={0.4} />
                <directionalLight position={[10, 10, 5]} intensity={0.8} />
                <RotatingCube />
            </Canvas>
        </div>
    );
}

export default App;