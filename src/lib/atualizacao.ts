import { podeSair } from './guarda'
import { comemorar } from './efeitos'
import { separarNovidades, type Novidade } from './novidades'

const cartoes = (l: Novidade[]) => l.flatMap(n => n.itens).map(([desenho, nome, texto], i) =>
  `<li style="animation-delay:${0.25 + Math.min(i, 5) * 0.12}s"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${desenho}"/></svg></i><span><b>${nome}</b><small>${texto}</small></span></li>`).join('')

/** Tela mostrada na primeira abertura depois de uma versão com novidades. Devolve false se não há o que contar. */
export function mostrarAtualizacao(vista: string): boolean {
  const { novas, antigas } = separarNovidades(vista)
  if (!novas.length) return false
  const d = document.createElement('div')
  d.className = 'atualizou no-print'
  d.setAttribute('role', 'dialog')
  d.setAttribute('aria-label', 'Novidades do app')
  d.innerHTML = `<div class="nv-caixa"><div class="nv-topo"><span class="nv-selo">NOVIDADE · ${__VERSAO__.replace(/\.0$/, '')}</span><i></i><i></i><i></i><img src="${import.meta.env.BASE_URL}chama.png" alt=""></div>
<div class="nv-corpo"><h2>${novas[0].titulo}</h2><p>O que mudou para servir melhor no seu ministério</p>
<ul>${cartoes(novas)}</ul>
<button class="btn nv-ir" type="button">Vamos lá</button>
${antigas.length ? '<button class="nv-antes" type="button">Ver novidades anteriores</button>' : ''}</div></div>`
  document.body.append(d)
  const ir = d.querySelector<HTMLButtonElement>('.nv-ir')!
  ir.onclick = () => { d.classList.add('saindo'); setTimeout(() => d.remove(), 350) }
  const antes = d.querySelector<HTMLButtonElement>('.nv-antes')
  if (antes) antes.onclick = () => { d.querySelector('ul')!.insertAdjacentHTML('beforeend', cartoes(antigas)); antes.remove() }
  setTimeout(() => { if (d.isConnected) { comemorar(); ir.focus({ preventScroll: true }) } }, 600)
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
    faixa.innerHTML = '<span>Saiu uma versão nova</span><button type="button" class="btn">Atualizar</button>'
    faixa.querySelector('button')!.onclick = () => { void podeSair().then(sim => { if (sim) location.reload() }) }
    document.body.append(faixa)
  }
  document.addEventListener('visibilitychange', () => void olhar())
  setInterval(() => void olhar(), 10 * 60_000)
  setTimeout(() => void olhar(), 8000)
}
