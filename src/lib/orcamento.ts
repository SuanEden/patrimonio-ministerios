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
}

export interface Orcamento {
  id: string
  nome: string
  data_projeto: string | null
  responsavel_id: string | null
  status: 'rascunho' | 'aprovado' | 'concluido' | 'cancelado'
  observacoes: string | null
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

export function textoWhatsApp(o: Orcamento, itens: ItemOrcamento[], ministerio: string): string {
  const t = totais(itens)
  const linhas = [`*${o.nome}* · ${ministerio}`, o.data_projeto ? `Data: ${o.data_projeto.split('-').reverse().join('/')}` : '', `Situação: ${STATUS_ORCAMENTO[o.status]}`, '']
  for (const i of ordenarItens(itens)) {
    linhas.push(`${i.comprado ? '✅' : '▫️'} ${i.quantidade}× ${i.descricao}${i.origem === 'estoque' ? ' (do estoque)' : ` — ${moeda(subtotal(i))}`}`)
  }
  linhas.push('', `*Total a gastar:* ${moeda(t.total)}`, `Já comprado: ${moeda(t.pago)} · Falta: ${moeda(t.faltaComprar)}`)
  return linhas.filter((l, k, a) => !(l === '' && a[k - 1] === '')).join('\n')
}

export const linkWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`
