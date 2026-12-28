import type { Equipamento } from './tipos'
import { cliente } from './dados'
import { avisar } from './interacao'

/** Só patrimônio disponível alterna entre guardado e em uso. */
export const podeAlternar = (e: Equipamento) => e.tipo === 'patrimonio' && e.situacao === 'disponivel' && typeof e.no_uso === 'boolean'

export async function alternarUso(e: Equipamento, recarregar: () => Promise<void>) {
  const { data, error } = await cliente().from('equipamentos').update({ no_uso: !e.no_uso }).eq('id', e.id).select('id')
  if (error || !data?.length) return avisar('Não foi possível salvar.')
  await recarregar()
  avisar(e.no_uso ? 'Marcado como guardado' : 'Marcado como em uso')
}
