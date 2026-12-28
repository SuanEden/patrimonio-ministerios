import { emAtraso } from './formato'
import type { Emprestimo, Equipamento, Membro } from './tipos'

export const iniciais = (nome: string) => nome.split(/\s+/).filter(p => /^\p{L}/u.test(p)).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?'

/** Junta as retiradas abertas por pessoa; atrasados primeiro. */
export function quemEstaCom(emprestimos: Emprestimo[], equipamentos: Equipamento[], membros: Membro[]) {
  const grupos = new Map<string, { chave: string; nome: string; atrasado: boolean; itens: { id: string; nome: string; ate: string | null }[] }>()
  for (const x of emprestimos) {
    const nome = membros.find(m => m.id === x.membro_id)?.nome ?? x.local_destino ?? 'Sem nome'
    const chave = x.membro_id ?? nome
    const g = grupos.get(chave) ?? { chave, nome, atrasado: false, itens: [] }
    g.itens.push({ id: x.equipamento_id, nome: equipamentos.find(e => e.id === x.equipamento_id)?.nome ?? 'Equipamento', ate: x.devolucao_prevista })
    g.atrasado ||= emAtraso(x.devolucao_prevista)
    grupos.set(chave, g)
  }
  return [...grupos.values()].sort((a, b) => Number(b.atrasado) - Number(a.atrasado) || a.nome.localeCompare(b.nome, 'pt-BR'))
}
