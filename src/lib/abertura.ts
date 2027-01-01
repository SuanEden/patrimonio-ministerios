import { semMovimento } from './movimento'

/** Abertura: os equipamentos voam para o centro, a marca aparece e o leitor de QR a confere.
 *  Uma vez por sessão; um toque pula; nada com "reduzir movimento". */
export function tocarAbertura() {
  if (semMovimento() || sessionStorage.getItem('abertura')) return
  sessionStorage.setItem('abertura', '1')
  const caixa = document.createElement('div')
  caixa.className = 'entrada no-print'
  caixa.setAttribute('aria-hidden', 'true')
  // câmera, microfone, tela e caixa
  const coisas = [
    ['M4 8h4l2-3h4l2 3h4v11H4z M12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z', '-150px', '-190px', '#7ee0c0'],
    ['M9 3h6v10H9z M5 11a7 7 0 0014 0 M12 18v4', '150px', '-170px', '#ffd27a'],
    ['M3 4h18v12H3z M8 21h8 M12 16v5', '-160px', '180px', '#ff9aae'],
    ['M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10', '155px', '190px', '#9b8cff'],
  ].map(([d, x, y, cor], i) => `<svg class="ab-coisa" viewBox="0 0 24 24" style="--x:${x};--y:${y};color:${cor};animation-delay:${i * 0.11}s"><path d="${d}"/></svg>`).join('')
  const letras = [...'Ministérios'].map((l, i) => `<b style="animation-delay:${1.25 + i * 0.04}s">${l}</b>`).join('')
  caixa.innerHTML = `<div class="ab-palco">${coisas}<span class="ab-clarao"></span>
<img class="ab-logo" src="${import.meta.env.BASE_URL}favicon.svg" alt="" width="104" height="104">
<span class="ab-mira"><i></i></span></div><strong>${letras}</strong><small>Tudo do ministério no lugar.</small>`
  document.body.append(caixa)
  let saiu = false
  const sair = () => { if (saiu) return; saiu = true; caixa.classList.add('saindo'); setTimeout(() => caixa.remove(), 460) }
  caixa.onclick = sair
  setTimeout(sair, 2500)
}
