import React, { useState } from 'react';

function App() {
    const [testMessage, setTestMessage] = useState('🚀 HoloForge Loading...');

    return (
        <div style={{ 
            width: '100vw', 
            height: '100vh', 
            backgroundColor: '#222',
            color: 'white',
            fontFamily: 'Arial, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            padding: '20px'
        }}>
            <h1 style={{ color: '#00ffff' }}>🚀 HoloForge - 3D Model Viewer</h1>
            <p>{testMessage}</p>
            
            <button 
                onClick={() => setTestMessage('✅ React is working!')}
                style={{
                    padding: '10px 20px',
                    backgroundColor: '#0088ff',
                    color: 'white',
                    border: 'none',
                    cursor: 'pointer',
                    marginTop: '10px',
                    width: 'fit-content'
                }}
            >
                Test React
            </button>
            
            <div style={{ 
                marginTop: '20px',
                padding: '20px',
                backgroundColor: '#333',
                borderRadius: '5px'
            }}>
                <p><strong>Status:</strong> Basic React app is working</p>
                <p><strong>Next:</strong> Will add Three.js ModelViewer component</p>
            </div>
        </div>
    );
}

export default App;