import { lerValor } from './formato'
import type { Equipamento } from './tipos'

export type Falta = 'valor' | 'local' | 'foto'
export const falta = (e: Equipamento, f: Falta) => (f === 'valor' ? e.valor_centavos == null : f === 'local' ? !e.local : !e.foto_path)
export const incompletos = (itens: Equipamento[]) => itens.filter(e => e.situacao !== 'baixado' && (falta(e, 'valor') || falta(e, 'local') || falta(e, 'foto')))

export interface Rascunho { valor?: string; local?: string }

/** Só o que foi preenchido; campo em branco não apaga o que já existe. */
export function mudancas(r: Rascunho): { dados: { valor_centavos?: number; local?: string }; erro?: string } {
  const dados: { valor_centavos?: number; local?: string } = {}
  const valor = lerValor(r.valor ?? '')
  if (Number.isNaN(valor)) return { dados: {}, erro: 'Valor inválido. Use o formato 1.234,56.' }
  if (valor != null) dados.valor_centavos = valor
  if (r.local?.trim()) dados.local = r.local.trim().slice(0, 80)
  return { dados }
}
