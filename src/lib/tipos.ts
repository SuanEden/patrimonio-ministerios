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
  manutencao_cada_dias: number | null
  ultima_manutencao: string | null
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

export interface Membro {
  id: string
  user_id: string | null
  nome: string
  email: string | null
  telefone: string | null
  funcao: string | null
  papel: Papel
  ativo: boolean
}

export type TipoMovimentacao = 'retirada' | 'devolucao' | 'manutencao' | 'retorno_manutencao' | 'entrada' | 'saida' | 'baixa'

export interface Movimentacao {
  id: string
  tipo: TipoMovimentacao
  quantidade: number
  motivo: string | null
  membro_id: string | null
  devolucao_prevista: string | null
  termo_aceito: boolean
  foto_path: string | null
  conservacao_apos: Conservacao | null
  criado_por: string | null
  criado_em: string
}

export interface Emprestimo {
  equipamento_id: string
  membro_id: string | null
  devolucao_prevista: string | null
  retirado_em: string
}

export interface Alteracao {
  id: number
  tabela: string
  registro_id: string
  acao: 'insert' | 'update' | 'delete'
  usuario: string | null
  antes: Record<string, unknown> | null
  depois: Record<string, unknown> | null
  criado_em: string
}
