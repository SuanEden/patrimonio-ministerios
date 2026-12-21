import { cliente } from './dados'
import type { Equipamento, Movimentacao } from './tipos'

/** Agrupa por chave somando quantidade de itens (consumíveis contam a quantidade) e valor. */
export function resumoPor(itens: Equipamento[], chave: (e: Equipamento) => string) {
  const m = new Map<string, { nome: string; itens: number; valor: number }>()
  for (const e of itens) {
    if (e.situacao === 'baixado') continue
    const k = chave(e)
    const r = m.get(k) ?? { nome: k, itens: 0, valor: 0 }
    const q = e.tipo === 'consumivel' ? e.quantidade : 1
    r.itens += q
    r.valor += (e.valor_centavos ?? 0) * q
    m.set(k, r)
  }
  return [...m.values()].sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
}

export async function carregarMovimentacoesPeriodo(ministerioId: string, dias: number): Promise<(Movimentacao & { equipamento_id: string })[]> {
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString()
  const { data, error } = await cliente().from('movimentacoes')
    .select('id, equipamento_id, tipo, quantidade, motivo, membro_id, devolucao_prevista, termo_aceito, foto_path, conservacao_apos, criado_por, criado_em')
    .eq('ministerio_id', ministerioId).gte('criado_em', desde).order('criado_em', { ascending: false }).limit(5000)
  if (error) throw error
  return data as unknown as (Movimentacao & { equipamento_id: string })[]
}
