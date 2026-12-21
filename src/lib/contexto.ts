import type { Emprestimo, Equipamento, Membro, Vinculo } from './tipos'

export interface Contexto {
  vinculo: Vinculo
  equipamentos: Equipamento[]
  membros: Membro[]
  emprestimos: Emprestimo[]
  recarregar: () => Promise<void>
  podeEditar: boolean
  ehAdmin: boolean
}

export type Vista =
  | { t: 'lista' }
  | { t: 'detalhe'; id: string }
  | { t: 'form'; id?: string; codigo?: string; anexarA?: string }
