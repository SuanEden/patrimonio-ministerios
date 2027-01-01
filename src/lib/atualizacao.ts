import { podeSair } from './guarda'
import { comemorar } from './efeitos'

const NOVIDADES = [
  'Membros de todos os ministérios, separados',
  'Na ficha, veja e mude todos os ministérios da pessoa',
  'Edite nome, telefone e e-mail na ficha',
  'Ficha nova ao lado da lista, em abas',
  'Lista de membros e aba Função mais fáceis de ler',
  'Mais movimento: telas, listas, fichas e toques respondem',
  'Busca de pessoas; o item abre para ver, com botão Editar',
  'O botão e a busca do topo mudam conforme a aba',
  'Cargos acumulados: líder, coordenador e tesoureiro',
  'Cultos fixos na agenda, postos com vagas e “Vou / Não posso”',
  'Lista de nomes no evento, convidado do Louvor e grupos do WhatsApp',
  'Rotinas: conferência, compras, validade, visitas e ocorrências',
  'Toque na foto do item para ampliar',
  'Peças do item e cadastro sem etiqueta',
  'Apagar agora pede duas confirmações',
]

/** Tela mostrada na primeira abertura depois de uma versão nova. */
export function mostrarAtualizacao() {
  const d = document.createElement('div')
  d.className = 'atualizou no-print'
  d.setAttribute('role', 'dialog')
  d.setAttribute('aria-label', 'O app foi atualizado')
  d.innerHTML = `<div><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="at-trilho" cx="60" cy="60" r="50"/><circle class="at-volta" cx="60" cy="60" r="50" pathLength="100"/><path class="at-certo" d="M38 62l15 15 30-32" pathLength="100"/></svg>
<h2><span class="at-antes">Atualizando…</span><span class="at-depois">Atualizado!</span></h2><p>Versão ${__VERSAO__}</p>
<ul>${NOVIDADES.map((n, i) => `<li style="animation-delay:${1.7 + i * 0.18}s">${n}</li>`).join('')}</ul>
<button class="btn" type="button">Começar</button></div>`
  document.body.append(d)
  const botao = d.querySelector('button')!
  botao.onclick = () => { d.classList.add('saindo'); setTimeout(() => d.remove(), 350) }
  setTimeout(() => { if (d.isConnected) { comemorar(); botao.focus() } }, 1500)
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
