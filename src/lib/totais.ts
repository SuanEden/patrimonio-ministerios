import type { Equipamento } from './tipos'

type ComValor = Pick<Equipamento, 'valor_centavos' | 'tipo' | 'quantidade'>
export const valorDe = (e: ComValor) => (e.valor_centavos ?? 0) * (e.tipo === 'consumivel' ? e.quantidade : 1)
export const valorEmEstoque = (itens: ComValor[]) => itens.reduce((s, e) => s + valorDe(e), 0)

/** "R$ 18.450" e ",00" separados, para os centavos ficarem discretos. */
export function partesDoValor(texto: string): [string, string] {
  const i = texto.lastIndexOf(',')
  return i < 0 ? [texto, ''] : [texto.slice(0, i), texto.slice(i)]
}
