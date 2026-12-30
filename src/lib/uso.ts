import type { Equipamento } from './tipos'
import { cliente } from './dados'
import { avisar } from './interacao'

/** Só patrimônio disponível alterna entre guardado e em uso. */
export const podeAlternar = (e: Equipamento) => e.tipo === 'patrimonio' && e.situacao === 'disponivel' && typeof e.no_uso === 'boolean'

/** Explica por que o toque na situação não troca este item. */
export function motivoSemTroca(e: Equipamento, offline: boolean): string {
  if (offline) return 'Sem conexão: não dá para trocar agora.'
  if (e.tipo === 'consumivel') return 'Item de consumo não tem Guardado/Em uso.'
  if (e.situacao === 'em_uso') return 'Item emprestado: devolva em Movimentar.'
  if (e.situacao === 'manutencao') return 'Item em manutenção: registre a volta em Movimentar.'
  if (e.situacao === 'baixado') return 'Item baixado não pode ser alterado.'
  return 'Você não tem permissão para alterar este item.'
}

export async function alternarUso(e: Equipamento, recarregar: () => Promise<void>) {
  const { data, error } = await cliente().from('equipamentos').update({ no_uso: !e.no_uso }).eq('id', e.id).select('id')
  if (error || !data?.length) return avisar('Não foi possível salvar.')
  await recarregar()
  avisar(e.no_uso ? 'Marcado como guardado' : 'Marcado como em uso')
}
