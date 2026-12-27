import { semMovimento } from './movimento'

/** Abertura no roteiro do NEXO Bank: blocos sobem, a linha liga os pontos, tudo vira a marca e um anel se abre.
 *  Uma vez por sessão; um toque pula; nada com "reduzir movimento". */
export function tocarAbertura() {
  if (semMovimento() || sessionStorage.getItem('abertura')) return
  sessionStorage.setItem('abertura', '1')
  const caixa = document.createElement('div')
  caixa.className = 'entrada no-print'
  caixa.setAttribute('aria-hidden', 'true')
  const blocos = [[52, 152, 48, '#7ee0c0'], [102, 122, 78, '#ffd27a'], [152, 138, 62, '#ff9aae'], [202, 86, 114, '#9b8cff']]
    .map(([x, y, h, c], i) => `<rect class="en-bloco" style="animation-delay:${0.1 + i * 0.12}s;fill:${c}" x="${x}" y="${y}" width="26" height="${h}" rx="9"/>`).join('')
  const pontos = [[65, 134], [115, 104], [165, 120], [215, 68]]
    .map(([x, y], i) => `<circle class="en-ponto" style="animation-delay:${0.75 + i * 0.2}s" cx="${x}" cy="${y}" r="7"/>`).join('')
  caixa.innerHTML = `<svg viewBox="0 0 280 250"><g class="en-some">${blocos}<path class="en-linha" d="M65 134L115 104L165 120L215 68"/>${pontos}</g>
<circle class="en-anel" cx="140" cy="130" r="56"/><image class="en-logo" href="${import.meta.env.BASE_URL}favicon.svg" x="92" y="82" width="96" height="96"/></svg>
<strong>Patrimônio</strong><small>Tudo do ministério no lugar.</small>`
  document.body.append(caixa)
  let saiu = false
  const sair = () => { if (saiu) return; saiu = true; caixa.classList.add('saindo'); setTimeout(() => caixa.remove(), 460) }
  caixa.onclick = sair
  setTimeout(sair, 3100)
}
