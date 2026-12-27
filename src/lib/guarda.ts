import { confirmar } from './interacao'

let sujo = false
export const marcarDigitado = (v: boolean) => { sujo = v }
export const temDigitado = () => sujo

/** Antes de sair de um formulário mexido, pergunta se pode descartar. */
export async function podeSair(): Promise<boolean> {
  if (!sujo) return true
  const sim = await confirmar('Descartar o que você digitou?', 'Descartar', true)
  if (sim) sujo = false
  return sim
}

window.addEventListener('beforeunload', e => { if (sujo) e.preventDefault() })
