import { StrictMode } from 'react'
import '@fontsource-variable/inter'
import '@fontsource/bebas-neue'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
