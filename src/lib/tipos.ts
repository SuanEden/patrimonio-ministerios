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

export type Conservacao = 'novo' | 'bom' | 'regular' | 'danificado' | 'nao_informado'
export type Situacao = 'disponivel' | 'em_uso' | 'manutencao' | 'baixado'

export interface Equipamento {
  id: string
  ministerio_id: string
  tipo: 'patrimonio' | 'consumivel'
  codigo: string | null
  nome: string
  categoria: string | null
  marca: string | null
  modelo: string | null
  numero_serie: string | null
  conservacao: Conservacao
  situacao: Situacao
  local: string | null
  anexado_a: string | null
  quantidade: number
  quantidade_minima: number | null
  valor_centavos: number | null
  foto_path: string | null
  link: string | null
  observacoes: string | null
  data_compra: string | null
  garantia_ate: string | null
}

export interface Documento {
  id: string
  equipamento_id: string
  nome: string
  categoria: 'nota_fiscal' | 'manual' | 'garantia' | 'laudo' | 'outro'
  path: string
  mime: string
  tamanho: number
  criado_em: string
}
