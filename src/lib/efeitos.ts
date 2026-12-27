import { semMovimento } from './movimento'

/** Comemoração curta (do Nexo Listas): confete e vibração quando algo é concluído de verdade. */
export function comemorar() {
  navigator.vibrate?.(14)
  if (semMovimento()) return
  const cores = ['#60a5fa', '#a78bfa', '#34d399', '#fbbf24', '#f472b6']
  for (let i = 0; i < 26; i++) {
    const p = document.createElement('i')
    p.className = 'confete no-print'
    p.style.background = cores[i % cores.length]
    document.body.append(p)
    const a = (Math.PI * 2 * i) / 26 + Math.random() * 0.6, d = 110 * (0.5 + Math.random() * 0.7)
    p.animate?.([{ transform: 'scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(0)`, opacity: 0 }],
      { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.15,.7,.3,1)' }).finished.then(() => p.remove())
  }
}

/** Luz que segue o mouse dentro dos cartões (do NEXO Bank). */
let ultima = 0
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || performance.now() - ultima < 32) return
  const cartao = (e.target as Element).closest?.<HTMLElement>('.card, .linha, .acao')
  if (!cartao) return
  ultima = performance.now()
  const r = cartao.getBoundingClientRect()
  cartao.style.setProperty('--mx', `${e.clientX - r.left}px`)
  cartao.style.setProperty('--my', `${e.clientY - r.top}px`)
})

/** IDs que apareceram depois da primeira carga: recebem um contorno uma vez. */
const vistos = new Map<string, Set<string>>()
export const recentes = new Set<string>()
export function notarNovos(escopo: string, ids: string[]) {
  const antes = vistos.get(escopo)
  vistos.set(escopo, new Set(ids))
  if (!antes) return
  for (const id of ids) if (!antes.has(id)) { recentes.add(id); setTimeout(() => recentes.delete(id), 4000) }
}

/** Onda no ponto tocado, em botões e itens. */
window.addEventListener('pointerdown', e => {
  const alvo = (e.target as Element).closest?.<HTMLElement>('.btn, .acao, .chip, .linha, .bloco, .situacoes button, .barra button')
  if (!alvo || (alvo as HTMLButtonElement).disabled || semMovimento()) return
  const r = alvo.getBoundingClientRect(), lado = Math.max(r.width, r.height) * 2.2
  const onda = document.createElement('span')
  onda.className = 'onda'
  onda.setAttribute('aria-hidden', 'true')
  onda.style.cssText = `width:${lado}px;height:${lado}px;left:${e.clientX - r.left - lado / 2}px;top:${e.clientY - r.top - lado / 2}px`
  const caixa = document.createElement('span')
  caixa.className = 'onda-caixa'
  caixa.append(onda)
  alvo.append(caixa)
  setTimeout(() => caixa.remove(), 550)
}, { passive: true })
