/** Avisos curtos e confirmação própria, no lugar das janelas do navegador. */
export function avisar(texto: string) {
  let caixa = document.querySelector<HTMLElement>('.avisos')
  if (!caixa) {
    caixa = Object.assign(document.createElement('div'), { className: 'avisos no-print' })
    caixa.setAttribute('role', 'status')
    document.body.append(caixa)
  }
  const item = Object.assign(document.createElement('p'), { textContent: texto })
  caixa.append(item)
  setTimeout(() => item.remove(), 4000)
}

/** Janela de confirmação: "Voltar" à esquerda, ação à direita; Esc e o voltar do Android cancelam. */
export function confirmar(texto: string, acao = 'Confirmar', perigo = false): Promise<boolean> {
  return new Promise(resolver => {
    const d = document.createElement('dialog')
    d.className = 'janela'
    const p = Object.assign(document.createElement('p'), { textContent: texto, id: 'janela-texto' })
    d.setAttribute('aria-labelledby', p.id)
    const botoes = document.createElement('div')
    const nao = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sec', textContent: 'Voltar' })
    const sim = Object.assign(document.createElement('button'), { type: 'button', className: perigo ? 'btn btn-perigo' : 'btn', textContent: acao })
    nao.onclick = () => d.close()
    sim.onclick = () => d.close('sim')
    d.onclose = () => { d.remove(); resolver(d.returnValue === 'sim') }
    botoes.append(nao, sim)
    d.append(p, botoes)
    document.body.append(d)
    d.showModal()
    nao.focus()
  })
}

/** Apagar pede duas vezes: a primeira explica o que sai, a segunda confirma. */
export async function confirmarExclusao(texto: string, acao = 'Excluir'): Promise<boolean> {
  return await confirmar(texto, acao, true) && await confirmar('Tem certeza? Esta é a segunda confirmação.', `Sim, ${acao.toLowerCase()}`, true)
}
