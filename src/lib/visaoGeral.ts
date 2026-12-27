import { cliente } from './dados'
import { valorDe } from './totais'
import type { Equipamento } from './tipos'

export interface Soma { valor: number; manutencao: number }
type Linha = Pick<Equipamento, 'ministerio_id' | 'valor_centavos' | 'tipo' | 'quantidade' | 'situacao'>

/** Valor e itens parados de cada ministério (o banco só entrega o que o pastor pode ver). */
export async function somarPorMinisterio(): Promise<Map<string, Soma>> {
  const somas = new Map<string, Soma>()
  for (let de = 0; de < 20000; de += 1000) {
    const { data, error } = await cliente().from('equipamentos')
      .select('ministerio_id, valor_centavos, tipo, quantidade, situacao').order('id').range(de, de + 999)
    if (error) throw error
    for (const e of (data ?? []) as Linha[]) {
      const s = somas.get(e.ministerio_id) ?? { valor: 0, manutencao: 0 }
      somas.set(e.ministerio_id, { valor: s.valor + (e.situacao === 'baixado' ? 0 : valorDe(e)), manutencao: s.manutencao + (e.situacao === 'manutencao' ? 1 : 0) })
    }
    if ((data ?? []).length < 1000) break
  }
  return somas
}
