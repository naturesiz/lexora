import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design/index.css'
import { App } from './app/App'
import { preloadFirst } from './app/screens'

void preloadFirst().then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
))
