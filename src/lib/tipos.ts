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
  pastor?: boolean
  /** Só para quem está na liderança geral. */
  cargoGeral?: 'pastor' | 'coordenador'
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
  /** Lugar exato dentro do local. Ausente em banco sem a atualização. */
  ponto?: string | null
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
  manutencao_o_que?: string | null   // ausente enquanto o banco não tem a coluna
  emprestavel: boolean
  criado_em?: string
  no_uso?: boolean
  origem?: 'comprado' | 'doado' | null
  doador?: string | null
  limpeza_cada_dias?: number | null
  ultima_limpeza?: string | null
}

export interface Documento {
  id: string
  equipamento_id: string
  nome: string
  categoria: 'nota_fiscal' | 'manual' | 'garantia' | 'laudo' | 'outro' | 'termo_doacao'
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
  area?: string | null
  permissoes?: string[]
  papel: Papel
  /** O líder que também é coordenador. */
  coordena?: boolean
  ativo: boolean
}

export type TipoMovimentacao = 'retirada' | 'devolucao' | 'manutencao' | 'retorno_manutencao' | 'entrada' | 'saida' | 'baixa' | 'repasse'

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
  local_destino?: string | null
}

export interface Emprestimo {
  equipamento_id: string
  membro_id: string | null
  devolucao_prevista: string | null
  retirado_em: string
  local_destino?: string | null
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

export interface Reserva {
  id: string
  equipamento_id: string
  titulo: string
  inicio: string
  fim: string
  membro_id: string | null
  cancelada: boolean
}

export interface Inventario {
  id: string
  nome: string
  local: string | null
  status: 'aberto' | 'concluido'
  criado_em: string
  concluido_em: string | null
}

export interface PedidoEmprestimo {
  id: string
  equipamento_id: string
  origem_id: string
  destino_id: string
  origem_nome: string | null
  destino_nome: string | null
  equipamento_nome: string | null
  equipamento_codigo: string | null
  status: 'pendente' | 'aprovado' | 'recusado' | 'devolvido' | 'cancelado'
  devolucao_prevista: string | null
  mensagem: string | null
  criado_em: string
}

export interface ItemCatalogo {
  id: string
  ministerio_id: string
  ministerio_nome: string
  nome: string
  codigo: string | null
  categoria: string | null
  marca: string | null
  modelo: string | null
}
