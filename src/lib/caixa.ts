import { dataBR, moeda } from './formato'

export interface Lancamento {
  id: string
  tipo: 'entrada' | 'gasto' | 'repasse_saida' | 'repasse_entrada'
  valor_centavos: number
  descricao: string
  categoria: string | null
  data: string
  comprovante: string | null
  estorno_de: string | null
  autor: string | null
  criado_em: string
}

export const CATEGORIAS_GASTO = ['Equipamento', 'Manutenção', 'Material', 'Evento', 'Outros']

export const entrou = (l: Lancamento) => l.tipo === 'entrada' || l.tipo === 'repasse_entrada'
export const comSinal = (l: Lancamento) => (entrou(l) ? l.valor_centavos : -l.valor_centavos)

/** Para os totais do período, o que foi desfeito e o acerto dele não contam. */
export function valendo(todos: Lancamento[]): Lancamento[] {
  const desfeitos = new Set(todos.map(l => l.estorno_de).filter(Boolean))
  return todos.filter(l => !l.estorno_de && !desfeitos.has(l.id))
}

export function totais(lancamentos: Lancamento[]): { entrou: number; saiu: number } {
  const v = valendo(lancamentos)
  return {
    entrou: v.filter(entrou).reduce((s, l) => s + l.valor_centavos, 0),
    saiu: v.filter(l => !entrou(l)).reduce((s, l) => s + l.valor_centavos, 0),
  }
}

/** Para onde foi o dinheiro, do maior para o menor. */
export function gastosPorCategoria(lancamentos: Lancamento[]): { nome: string; total: number }[] {
  const soma = new Map<string, number>()
  for (const l of valendo(lancamentos).filter(x => !entrou(x))) {
    const nome = l.tipo === 'repasse_saida' ? 'Repasses' : l.categoria || 'Outros'
    soma.set(nome, (soma.get(nome) ?? 0) + l.valor_centavos)
  }
  return [...soma].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total)
}

export function porDia(lancamentos: Lancamento[]): { data: string; total: number; itens: Lancamento[] }[] {
  const dias = new Map<string, Lancamento[]>()
  const ordem = [...lancamentos].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em))
  for (const l of ordem) dias.set(l.data, [...(dias.get(l.data) ?? []), l])
  return [...dias].map(([data, itens]) => ({ data, itens, total: itens.reduce((s, l) => s + comSinal(l), 0) }))
}

/** Entrou e saiu em cada um dos últimos meses, do mais antigo até `ate` (AAAA-MM). */
export function porUltimosMeses(lancamentos: Lancamento[], ate: string, quantos: number): { mes: string; nome: string; entrou: number; saiu: number }[] {
  const [a, m] = ate.split('-').map(Number)
  return Array.from({ length: quantos }, (_, i) => {
    const d = new Date(Date.UTC(a, m - quantos + i, 1))
    const mes = d.toISOString().slice(0, 7)
    return { mes, nome: d.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', ''), ...totais(lancamentos.filter(l => l.data.startsWith(mes))) }
  })
}

export const nomeMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function resumoWhatsApp(ministerio: string, periodo: string, saldo: number, lancamentos: Lancamento[]): string {
  const t = totais(lancamentos)
  return [
    `*Caixa · ${ministerio}*`,
    periodo,
    '',
    `Entrou: ${moeda(t.entrou)}`,
    `Saiu: ${moeda(t.saiu)}`,
    ...gastosPorCategoria(lancamentos).map(c => `  • ${c.nome}: ${moeda(c.total)}`),
    '',
    `*Em caixa hoje (${dataBR(new Date().toLocaleDateString('en-CA'))}): ${moeda(saldo)}*`,
  ].join('\n')
}
