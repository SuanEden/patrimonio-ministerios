import type { Equipamento } from './tipos'

/** Itens ligados ficam dentro do principal. Se só o ligado aparece na busca, ele fica solto na lista. */
export function emArvore(lista: Equipamento[], todos: Equipamento[]) {
  const visiveis = new Set(lista.map(e => e.id))
  const raizes = lista.filter(e => !(e.anexado_a && visiveis.has(e.anexado_a)))
  const dentro = (id: string) => todos.filter(e => e.anexado_a === id).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return { raizes, dentro }
}

/** "Templo › Armário A" */
export const onde = (e: Pick<Equipamento, 'local' | 'ponto'>) => [e.local, e.ponto].filter(Boolean).join(' › ') || 'Sem local'
