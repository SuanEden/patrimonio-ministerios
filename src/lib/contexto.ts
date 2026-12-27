import type { Reserva, Emprestimo, Equipamento, Membro, Vinculo } from './tipos'

export interface Contexto {
  vinculo: Vinculo
  equipamentos: Equipamento[]
  membros: Membro[]
  emprestimos: Emprestimo[]
  reservas: Reserva[]
  offline: boolean
  recarregar: () => Promise<void>
  podeEditar: boolean
  ehAdmin: boolean
}

export type Vista =
  | { t: 'lista'; categoria?: string; local?: string; situacao?: string }
  | { t: 'detalhe'; id: string }
  | { t: 'form'; id?: string; codigo?: string; anexarA?: string }
