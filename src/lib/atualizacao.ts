import { podeSair } from './guarda'
import { comemorar } from './efeitos'

/** Só as mais recentes: a mais nova primeiro. */
const NOVIDADES = [
  'Membros: cartões ou lista, organograma com a pessoa ao lado e quadros de cargos e funções',
  'Agenda no computador: calendário do mês, com opção de ver em lista',
  'Celular: barra com as 5 áreas e um Início mais simples',
  'Início novo: resumo das áreas, o que precisa de você e o próximo culto ao lado',
  'Visual novo: cores, tela de entrada, menus e a chama da igreja como logo',
  'Novo nome: Ministérios',
  'Tela “Cargos e funções” e organograma pela ordem de poder',
  'Histórico de mudanças, cópia de segurança e guia de troca de pastor',
  'Início com avisos, próximos eventos e o que espera por você',
  'Uma busca só: item, pessoa ou evento',
  'Rotinas: conferência, compras, validade, visitas e ocorrências',
  'Lista de nomes no evento, convidado do Louvor e grupos do WhatsApp',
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
  setTimeout(() => { if (d.isConnected) { comemorar(); botao.focus({ preventScroll: true }) } }, 1500)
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
