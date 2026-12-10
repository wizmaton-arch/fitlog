import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { db } from './db'

// Minta browser agar data tidak dihapus otomatis saat penyimpanan penuh.
navigator.storage?.persist?.().catch(() => {})
db.open().catch((e) => console.error(e))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
