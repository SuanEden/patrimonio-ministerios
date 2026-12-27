import { semMovimento } from './movimento'

/** Abertura animada: uma vez por sessão, um toque pula, nada com "reduzir movimento". */
export function tocarAbertura() {
  if (semMovimento() || sessionStorage.getItem('abertura')) return
  sessionStorage.setItem('abertura', '1')
  const caixa = document.createElement('div')
  caixa.className = 'entrada no-print'
  caixa.setAttribute('aria-hidden', 'true')
  caixa.innerHTML = `<div class="blocos"><i></i><i></i><i></i></div><img src="${import.meta.env.BASE_URL}favicon.svg" alt=""><strong>Patrimônio</strong><small>Tudo do ministério no lugar.</small>`
  document.body.append(caixa)
  const sair = () => { caixa.classList.add('saindo'); setTimeout(() => caixa.remove(), 400) }
  caixa.onclick = sair
  setTimeout(sair, 1800)
}
