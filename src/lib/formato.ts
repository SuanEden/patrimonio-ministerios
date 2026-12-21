import type { Conservacao, Equipamento, Situacao } from './tipos'

export const SITUACAO: Record<Situacao, string> = {
  disponivel: 'Disponível', em_uso: 'Em uso', manutencao: 'Em manutenção', baixado: 'Baixado',
}
export const CONSERVACAO: Record<Conservacao, string> = {
  novo: 'Novo', bom: 'Bom', regular: 'Regular', danificado: 'Danificado', nao_informado: 'Não informado',
}
export const CATEGORIA_DOC: Record<string, string> = {
  nota_fiscal: 'Nota fiscal', manual: 'Manual', garantia: 'Garantia', laudo: 'Laudo', outro: 'Outro',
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
