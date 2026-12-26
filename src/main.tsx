import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/frame.css'
import App from './App'
import { recoverFromStaleBuild } from './staleBuild'

recoverFromStaleBuild(import.meta.url)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
