import type { Equipamento } from './tipos'

/** Espelha as regras do banco (migração 20261230); o banco é quem manda. */
export function podeEquipamento(permissoes: string[], categoria: string | null | undefined): boolean {
  return permissoes.includes('equip:*') || (!!categoria && permissoes.includes(`equip:${categoria}`))
}

/** Item de um kit segue a categoria do item principal. */
export function categoriaDoKit(e: Pick<Equipamento, 'categoria' | 'anexado_a'>, todos: Equipamento[]): string | null {
  return e.anexado_a ? todos.find(x => x.id === e.anexado_a)?.categoria ?? null : e.categoria
}
