import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './nexo.css'
import './movimento.css'
import './polimento.css'
import './organizacao.css'
import './premium.css'
import './lib/efeitos'
import App from './App'
import { tocarAbertura } from './lib/abertura'
import { mostrarAtualizacao, vigiarVersao } from './lib/atualizacao'

if (localStorage.getItem('letra') === 'grande') document.documentElement.dataset.letra = 'grande'
const vista = localStorage.getItem('versao')
if (vista && vista !== __VERSAO__) mostrarAtualizacao()
else tocarAbertura()
localStorage.setItem('versao', __VERSAO__)
if (import.meta.env.PROD) vigiarVersao()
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
