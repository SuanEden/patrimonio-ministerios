import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './nexo.css'
import App from './App'

if (localStorage.getItem('valores') === 'ocultos') document.documentElement.dataset.valores = 'ocultos'
if (localStorage.getItem('cor') === 'verde') document.documentElement.dataset.cor = 'verde'
if (localStorage.getItem('tema') === 'escuro') document.documentElement.dataset.tema = 'escuro'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`) })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
