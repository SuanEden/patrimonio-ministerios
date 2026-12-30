import type { Conservacao, Equipamento, Situacao } from './tipos'

export const SITUACAO: Record<Situacao, string> = {
  disponivel: 'Disponível', em_uso: 'Emprestado', manutencao: 'Em manutenção', baixado: 'Baixado',
}

/** Item disponível aparece como "Guardado" ou "Em uso" (no próprio lugar); emprestado é outra coisa. */
export function rotuloSituacao(e: { situacao: Situacao; tipo: string; no_uso?: boolean }): string {
  if (e.situacao === 'disponivel' && e.tipo === 'patrimonio' && typeof e.no_uso === 'boolean') return e.no_uso ? 'Em uso' : 'Guardado'
  return SITUACAO[e.situacao]
}
export const CONSERVACAO: Record<Conservacao, string> = {
  novo: 'Novo', bom: 'Bom', regular: 'Regular', danificado: 'Danificado', nao_informado: 'Não informado',
}
export const CATEGORIA_DOC: Record<string, string> = {
  nota_fiscal: 'Nota fiscal', manual: 'Manual', garantia: 'Garantia', laudo: 'Laudo', outro: 'Outro', termo_doacao: 'Termo de doação',
}

export function moeda(centavos: number | null | undefined): string {
  if (centavos == null) return '—'
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** "1.234,56" ou "1234.56" → centavos; vazio → null; inválido → NaN. */
export function lerValor(texto: string): number | null {
  const t = texto.trim().replace(/^R\$\s*/, '')
  if (!t) return null
  const limpo = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return NaN
  return Math.round(Number(limpo) * 100)
}

export function centavosParaTexto(c: number | null): string {
  return c == null ? '' : (c / 100).toFixed(2).replace('.', ',')
}

/** Datas "AAAA-MM-DD" do banco, exibidas sem fuso. */
export function dataBR(d: string | null | undefined): string {
  if (!d) return '—'
  const [a, m, dia] = d.split('-')
  return `${dia}/${m}/${a}`
}

export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

export type EstadoGarantia = { tipo: 'sem' | 'vigente' | 'vencendo' | 'vencida'; dias: number | null }

/** Dias até a garantia vencer, contados em dias de calendário (sem horário). */
export function estadoGarantia(garantiaAte: string | null, hoje: Date = new Date(), aviso = 30): EstadoGarantia {
  if (!garantiaAte) return { tipo: 'sem', dias: null }
  const [a, m, d] = garantiaAte.split('-').map(Number)
  const fim = Date.UTC(a, m - 1, d)
  const ini = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  const dias = Math.round((fim - ini) / 86_400_000)
  if (dias < 0) return { tipo: 'vencida', dias }
  return { tipo: dias <= aviso ? 'vencendo' : 'vigente', dias }
}

export function semAcento(t: string): string {
  return t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Busca global: todas as palavras precisam aparecer em algum campo (sem acento, sem maiúsculas). */
export function combinaBusca(e: Equipamento, consulta: string): boolean {
  const palavras = semAcento(consulta).split(/\s+/).filter(Boolean)
  if (!palavras.length) return true
  const alvo = semAcento([e.codigo, e.nome, e.categoria, e.marca, e.modelo, e.numero_serie, e.local, e.observacoes].filter(Boolean).join(' '))
  return palavras.every(p => alvo.includes(p))
}

export function estoqueBaixo(e: Equipamento): boolean {
  return e.tipo === 'consumivel' && e.quantidade_minima != null && e.quantidade <= e.quantidade_minima
}

/** Nome de arquivo seguro para o caminho no armazenamento. */
export function nomeSeguro(bruto: string): string {
  const nome = bruto.split(/[\\/]/).pop() ?? ''
  const ponto = nome.lastIndexOf('.')
  const base = ponto > 0 ? nome.slice(0, ponto) : nome
  const ext = ponto > 0 ? nome.slice(ponto + 1) : ''
  const limpo = semAcento(base).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'arquivo'
  const e = ext.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)
  return e ? `${limpo}.${e}` : limpo
}

export const TIPO_MOVIMENTACAO: Record<string, string> = {
  retirada: 'Retirada', devolucao: 'Devolução', manutencao: 'Enviado para manutenção', retorno_manutencao: 'Voltou da manutenção',
  entrada: 'Entrada no estoque', saida: 'Saída do estoque', baixa: 'Baixa', repasse: 'Repassado',
}

export const PAPEL: Record<string, string> = { admin: 'Líder do ministério', editor: 'Coordenador do ministério', leitor: 'Liderado' }
export const CARGO_GERAL: Record<string, string> = { pastor: 'Pastor', coordenador: 'Coordenador geral' }

export type EstadoManutencao = { tipo: 'sem' | 'ok' | 'vencendo' | 'vencida'; dias: number | null; proxima: string | null }

export const PRAZOS: [number, string][] = [[30, '1 mês'], [90, '3 meses'], [180, '6 meses'], [365, '1 ano']]
export const nomePrazo = (dias: number) => PRAZOS.find(([d]) => d === dias)?.[1] ?? `${dias} ${dias === 1 ? 'dia' : 'dias'}`

/** Próxima revisão = última manutenção (ou data da compra) + intervalo. */
export function estadoManutencao(e: Pick<Equipamento, 'manutencao_cada_dias' | 'ultima_manutencao' | 'data_compra'>, hoje: Date = new Date(), aviso?: number): EstadoManutencao {
  const base = e.ultima_manutencao ?? e.data_compra
  if (!e.manutencao_cada_dias || !base) return { tipo: 'sem', dias: null, proxima: null }
  const [a, m, d] = base.split('-').map(Number)
  const proxima = new Date(Date.UTC(a, m - 1, d + e.manutencao_cada_dias))
  const iso = proxima.toISOString().slice(0, 10)
  const ini = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  const dias = Math.round((proxima.getTime() - ini) / 86_400_000)
  return { tipo: dias < 0 ? 'vencida' : dias <= (aviso ?? (e.manutencao_cada_dias <= 31 ? 7 : 30)) ? 'vencendo' : 'ok', dias, proxima: iso }
}

/** Próxima limpeza = última limpeza (ou cadastro) + intervalo. Avisa 7 dias antes. */
export function estadoLimpeza(e: Pick<Equipamento, 'limpeza_cada_dias' | 'ultima_limpeza' | 'criado_em'>, hoje: Date = new Date()): EstadoManutencao {
  return estadoManutencao({ manutencao_cada_dias: e.limpeza_cada_dias ?? null, ultima_manutencao: e.ultima_limpeza ?? null, data_compra: e.criado_em?.slice(0, 10) ?? null }, hoje, 7)
}

/** Devolução em atraso: data prevista já passou (comparando o dia, no horário local). */
export function emAtraso(prevista: string | null, agora: Date = new Date()): boolean {
  if (!prevista) return false
  const p = new Date(prevista)
  const fimDoDia = new Date(p.getFullYear(), p.getMonth(), p.getDate(), 23, 59, 59, 999)
  return agora.getTime() > fimDoDia.getTime()
}

export const ROTULO_CAMPO: Record<string, string> = {
  nome: 'Nome', codigo: 'Etiqueta', categoria: 'Categoria', marca: 'Marca', modelo: 'Modelo', numero_serie: 'Número de série',
  conservacao: 'Conservação', situacao: 'Situação', local: 'Local', quantidade: 'Quantidade', quantidade_minima: 'Quantidade mínima',
  valor_centavos: 'Valor', link: 'Link', observacoes: 'Observações', data_compra: 'Data da compra', garantia_ate: 'Garantia até',
  manutencao_cada_dias: 'Manutenção a cada (dias)', manutencao_o_que: 'O que fazer na manutenção', ultima_manutencao: 'Última manutenção', anexado_a: 'Kit', tipo: 'Tipo',
  no_uso: 'Em uso no local', origem: 'Como chegou', doador: 'Doado por', limpeza_cada_dias: 'Limpeza a cada (dias)', ultima_limpeza: 'Última limpeza', foto_path: 'Foto', emprestavel: 'Emprestável', papel: 'Papel', ativo: 'Ativo', email: 'E-mail', telefone: 'Telefone', funcao: 'Função',
}

export function valorLegivel(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (campo === 'valor_centavos') return moeda(Number(v))
  if (campo === 'data_compra' || campo === 'garantia_ate' || campo === 'ultima_manutencao' || campo === 'ultima_limpeza') return dataBR(String(v))
  if (campo === 'situacao') return SITUACAO[v as Situacao] ?? String(v)
  if (campo === 'conservacao') return CONSERVACAO[v as Conservacao] ?? String(v)
  if (campo === 'papel') return PAPEL[String(v)] ?? String(v)
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  return String(v)
}

/** Texto de data e hora local para campos datetime-local e telas. */
export const dataHoraBR = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Reserva em andamento ou nos próximos `dias` dias. */
export function reservaProxima<T extends { inicio: string; fim: string }>(rs: T[], agora: Date = new Date(), dias = 7): T[] {
  const limite = agora.getTime() + dias * 86_400_000
  return rs.filter(r => new Date(r.fim).getTime() >= agora.getTime() && new Date(r.inicio).getTime() <= limite)
}
