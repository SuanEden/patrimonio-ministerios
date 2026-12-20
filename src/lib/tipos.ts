export type Papel = 'admin' | 'editor' | 'leitor'

export interface Ministerio {
  id: string
  nome: string
  sigla: string
  cor: string
}

export interface Vinculo {
  ministerio: Ministerio
  papel: Papel
  membroId: string
}
