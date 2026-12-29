import type { Reserva, Emprestimo, Equipamento, Membro, Vinculo } from './tipos'

export interface Contexto {
  /** A partir deste valor (centavos) o item é patrimônio. */
  limite: number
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
  /** Líder ou coordenador do ministério. */
  ehAdmin: boolean
  /** Só o líder (e pastor/coordenador geral): coloca pessoas e muda cargos. */
  ehLider: boolean
  /** Abre a tela de etiquetas com este item já marcado. */
  imprimirEtiqueta?: (id: string) => void
}

/** Item de orçamento que está sendo levado para o estoque. */
export interface Compra { item: string; nome: string; valor_centavos: number; quantidade: number }

export type Vista =
  | { t: 'lista'; categoria?: string; local?: string; situacao?: string }
  | { t: 'detalhe'; id: string; lido?: boolean }
  | { t: 'form'; id?: string; codigo?: string; anexarA?: string; compra?: Compra }
