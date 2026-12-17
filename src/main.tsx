import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import PrintPage from './pages/PrintPage'
import { initTelegram } from './lib/telegram'

initTelegram()

createRoot(document.getElementById('root')!).render(
  <StrictMode>{location.pathname === '/print' ? <PrintPage /> : <App />}</StrictMode>,
)
