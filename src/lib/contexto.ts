import type { Reserva, Emprestimo, Equipamento, Membro, Vinculo } from './tipos'

export interface Contexto {
  vinculo: Vinculo
  /** Outros ministérios que a pessoa logada lidera (para anexar pessoas). */
  outrosQueLidero: Vinculo[]
  equipamentos: Equipamento[]
  membros: Membro[]
  emprestimos: Emprestimo[]
  reservas: Reserva[]
  offline: boolean
  recarregar: () => Promise<void>
  podeEditar: boolean
  /** Pode mexer neste item (pelo cargo ou por permissão dada à pessoa). */
  podeItem: (e: { categoria: string | null; anexado_a: string | null }) => boolean
  algumEquip: boolean
  podeOrcar: boolean
  podeEscalar: boolean
  ehAdmin: boolean
}

export type Vista =
  | { t: 'lista'; categoria?: string; local?: string; situacao?: string }
  | { t: 'detalhe'; id: string }
  | { t: 'form'; id?: string; codigo?: string; anexarA?: string }
