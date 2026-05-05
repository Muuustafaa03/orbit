import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { OrbitAudioProvider } from './OrbitAudioContext'
import { OrbitProvider } from './orbitContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OrbitProvider>
      <OrbitAudioProvider>
        <App />
      </OrbitAudioProvider>
    </OrbitProvider>
  </StrictMode>,
)
