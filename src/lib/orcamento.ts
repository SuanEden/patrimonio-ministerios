import { moeda } from './formato'

export interface ItemOrcamento {
  id: string
  orcamento_id: string
  origem: 'estoque' | 'compra' | 'reposicao'
  equipamento_id: string | null
  descricao: string
  quantidade: number
  valor_unit_centavos: number
  prioridade: 'alta' | 'media' | 'baixa'
  link: string | null
  comprado: boolean
  grupo?: string | null
  link_similar?: string | null
  observacao?: string | null
  motivo?: string | null
  ordem?: number
}

export interface Orcamento {
  id: string
  nome: string
  data_projeto: string | null
  responsavel_id: string | null
  status: 'rascunho' | 'aprovado' | 'concluido' | 'cancelado'
  observacoes: string | null
  justificativa?: string | null
}

export const STATUS_ORCAMENTO: Record<Orcamento['status'], string> = { rascunho: 'Rascunho', aprovado: 'Aprovado', concluido: 'Concluído', cancelado: 'Cancelado' }
export const PRIORIDADE: Record<ItemOrcamento['prioridade'], string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }
export const ORIGEM: Record<ItemOrcamento['origem'], string> = { estoque: 'Do estoque', compra: 'Compra', reposicao: 'Reposição' }

export const subtotal = (i: ItemOrcamento) => i.quantidade * i.valor_unit_centavos

/** Só o que precisa ser comprado entra no total a gastar; itens do estoque já existem. */
export function totais(itens: ItemOrcamento[]) {
  const comprar = itens.filter(i => i.origem !== 'estoque')
  const total = comprar.reduce((s, i) => s + subtotal(i), 0)
  const pago = comprar.filter(i => i.comprado).reduce((s, i) => s + subtotal(i), 0)
  const estoque = itens.filter(i => i.origem === 'estoque').reduce((s, i) => s + subtotal(i), 0)
  return { total, pago, faltaComprar: total - pago, estoque, itensComprar: comprar.length, itensComprados: comprar.filter(i => i.comprado).length }
}

const ORDEM = { alta: 0, media: 1, baixa: 2 } as const
export const ordenarItens = (itens: ItemOrcamento[]) =>
  [...itens].sort((a, b) => Number(a.comprado) - Number(b.comprado) || ORDEM[a.prioridade] - ORDEM[b.prioridade] || a.descricao.localeCompare(b.descricao))

/** Pastas na ordem em que foram montadas; itens sem pasta ficam no fim. */
export function emGrupos(itens: ItemOrcamento[]): { grupo: string; itens: ItemOrcamento[]; total: number }[] {
  const m = new Map<string, ItemOrcamento[]>()
  for (const i of [...itens].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))) {
    const k = i.grupo ?? ''
    const g = m.get(k)
    if (g) g.push(i); else m.set(k, [i])
  }
  return [...m].sort((a, b) => Number(!a[0]) - Number(!b[0]))
    .map(([grupo, lista]) => ({ grupo, itens: ordenarItens(lista), total: totais(lista).total }))
}

export function textoWhatsApp(o: Orcamento, itens: ItemOrcamento[], ministerio: string): string {
  const t = totais(itens)
  const linhas = [`*🛒 ${o.nome}* · ${ministerio}`, o.data_projeto ? `Data: ${o.data_projeto.split('-').reverse().join('/')}` : '',
    `*${itens.length} ${itens.length === 1 ? 'item' : 'itens'} · Total previsto: ${moeda(t.total)}*`, ...(o.justificativa ? ['', o.justificativa] : []), '━━━━━━━━━━━━━━']
  const grupos = emGrupos(itens)
  for (const g of grupos) {
    linhas.push('')
    if (g.grupo) linhas.push(`*📁 ${g.grupo}*`)
    else if (grupos.length > 1) linhas.push('*📁 Sem pasta*')
    for (const i of g.itens) {
      const qtd = i.quantidade > 1 ? `${i.quantidade}× ` : ''
      linhas.push(`${i.comprado ? '✅' : '•'} ${qtd}${i.descricao}${i.origem === 'estoque' ? ' (do estoque)' : ` — ${moeda(subtotal(i))}`}`)
      if (i.observacao) linhas.push(`_Obs.: ${i.observacao}_`)
      if (i.link && !i.comprado) linhas.push(i.link)
      if (i.link_similar && !i.comprado) linhas.push(`Parecido: ${i.link_similar}`)
    }
  }
  linhas.push('', `Já comprado: ${moeda(t.pago)} · *Falta: ${moeda(t.faltaComprar)}*`, '_Preços estimados, sem frete._')
  return linhas.filter((l, k, a) => !(l === '' && a[k - 1] === '')).join('\n')
}

export const linkWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`

export type VerPor = 'grupo' | 'prioridade' | 'item'

/** Divide o total a gastar para o gráfico: as maiores partes e, se sobrar muita coisa, "Outros". */
export function partes(itens: ItemOrcamento[], por: VerPor, maximo = 7): { nome: string; valor: number }[] {
  const soma = new Map<string, number>()
  for (const i of itens) {
    if (i.origem === 'estoque' || subtotal(i) <= 0) continue
    const nome = por === 'grupo' ? i.grupo || 'Sem pasta' : por === 'prioridade' ? `Prioridade ${PRIORIDADE[i.prioridade].toLowerCase()}` : i.descricao
    soma.set(nome, (soma.get(nome) ?? 0) + subtotal(i))
  }
  const lista = [...soma].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
  if (lista.length <= maximo) return lista
  return [...lista.slice(0, maximo - 1), { nome: 'Outros', valor: lista.slice(maximo - 1).reduce((s, x) => s + x.valor, 0) }]
}
