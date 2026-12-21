import type { Equipamento, Vinculo } from './tipos'

export interface Contexto {
  vinculo: Vinculo
  equipamentos: Equipamento[]
  recarregar: () => Promise<void>
  podeEditar: boolean
  ehAdmin: boolean
}

export type Vista =
  | { t: 'lista' }
  | { t: 'detalhe'; id: string }
  | { t: 'form'; id?: string; codigo?: string; anexarA?: string }
