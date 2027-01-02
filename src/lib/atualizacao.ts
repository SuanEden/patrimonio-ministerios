import { podeSair } from './guarda'
import { comemorar } from './efeitos'
import { separarNovidades, type Novidade } from './novidades'

const cartoes = (l: Novidade[]) => l.flatMap(n => n.itens).map(([desenho, nome, texto], i) =>
  `<li style="animation-delay:${0.25 + Math.min(i, 5) * 0.12}s"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${desenho}"/></svg></i><span><b>${nome}</b><small>${texto}</small></span></li>`).join('')

/** A animação curta que leva à tela nova: a chama acende e as ondas se abrem. */
const filme = (texto: string) => `<div class="nv-filme" aria-hidden="true"><b></b><b></b><b></b>${Array.from({ length: 14 }, (_, i) => `<u style="--g:${i * 26}deg;--d:${(i % 5) * 0.08}s"></u>`).join('')}<img src="${import.meta.env.BASE_URL}chama.png" alt=""><strong>${texto}</strong><em></em></div>`
const calmo = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** Tela mostrada na primeira abertura depois de uma versão com novidades. Devolve false se não há o que contar. */
export function mostrarAtualizacao(vista: string): boolean {
  const { novas, antigas } = separarNovidades(vista)
  if (!novas.length) return false
  const d = document.createElement('div')
  d.className = 'atualizou no-print'
  d.setAttribute('role', 'dialog')
  d.setAttribute('aria-label', 'Novidades do app')
  const tela = `<div class="nv-caixa"><div class="nv-topo"><span class="nv-selo">NOVIDADE · ${__VERSAO__.replace(/\.0$/, '')}</span><i></i><i></i><i></i><img src="${import.meta.env.BASE_URL}chama.png" alt=""></div>
<div class="nv-corpo"><h2>${novas[0].titulo}</h2><p>O que mudou para servir melhor no seu ministério</p>
<ul>${cartoes(novas)}</ul>
<button class="btn nv-ir" type="button">Vamos lá</button>
${antigas.length ? '<button class="nv-antes" type="button">Ver novidades anteriores</button>' : ''}</div></div>`
  let montada = false
  const montar = () => {
  if (montada || !d.isConnected) return
  montada = true
  d.innerHTML = tela
  const ir = d.querySelector<HTMLButtonElement>('.nv-ir')!
  ir.onclick = () => { d.classList.add('saindo'); setTimeout(() => d.remove(), 350) }
  const antes = d.querySelector<HTMLButtonElement>('.nv-antes')
  if (antes) antes.onclick = () => { d.querySelector('ul')!.insertAdjacentHTML('beforeend', cartoes(antigas)); antes.remove() }
  setTimeout(() => { if (d.isConnected) { comemorar(); ir.focus({ preventScroll: true }) } }, 600)
  }
  document.body.append(d)
  if (calmo()) montar()
  else {
    // Toque na animação para pular.
    d.innerHTML = filme('Chegou novidade')
    d.onclick = () => { d.onclick = null; montar() }
    setTimeout(montar, 2300)
  }
  return true
}

/** Com o app aberto, avisa quando sair versão nova e atualiza com um toque. */
export function vigiarVersao() {
  let avisado = false
  async function olhar() {
    if (avisado || document.hidden) return
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
      const { v } = await r.json() as { v?: string }
      if (!v || v === __VERSAO__) return
    } catch { return }
    avisado = true
    const faixa = document.createElement('div')
    faixa.className = 'nova-versao no-print'
    faixa.setAttribute('role', 'status')
    faixa.innerHTML = `<img src="${import.meta.env.BASE_URL}chama.png" alt=""><span><b>Tem novidade no app</b><small>Toque para ver o que chegou</small></span><button type="button" class="btn">Atualizar</button><button type="button" class="nv-depois" aria-label="Depois">✕</button>`
    faixa.querySelector<HTMLButtonElement>('.btn')!.onclick = () => { void podeSair().then(sim => {
      if (!sim) return
      if (calmo()) return location.reload()
      const d = document.createElement('div')
      d.className = 'atualizou no-print'
      d.innerHTML = filme('Preparando…')
      document.body.append(d)
      setTimeout(() => location.reload(), 1100)
    }) }
    faixa.querySelector<HTMLButtonElement>('.nv-depois')!.onclick = () => faixa.remove()
    document.body.append(faixa)
  }
  document.addEventListener('visibilitychange', () => void olhar())
  setInterval(() => void olhar(), 10 * 60_000)
  setTimeout(() => void olhar(), 8000)
}
