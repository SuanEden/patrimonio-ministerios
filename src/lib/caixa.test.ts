import { describe, expect, it } from 'vitest'
import { gastosPorCategoria, porDia, resumoWhatsApp, totais, type Lancamento } from './caixa'

const l = (id: string, tipo: Lancamento['tipo'], valor: number, extra: Partial<Lancamento> = {}): Lancamento =>
  ({ id, tipo, valor_centavos: valor, descricao: id, categoria: null, data: '2027-01-05', comprovante: null, estorno_de: null, autor: null, criado_em: id, ...extra })

const lista = [
  l('a', 'entrada', 80000), l('b', 'gasto', 8900, { categoria: 'Equipamento', data: '2027-01-08' }),
  l('c', 'repasse_saida', 15000), l('d', 'gasto', 500), l('e', 'entrada', 500, { estorno_de: 'd' }),
]

describe('caixa', () => {
  it('o que foi desfeito não entra nos totais', () => {
    expect(totais(lista)).toEqual({ entrou: 80000, saiu: 23900 })
    expect(gastosPorCategoria(lista)).toEqual([{ nome: 'Repasses', total: 15000 }, { nome: 'Equipamento', total: 8900 }])
  })
  it('agrupa por dia, do mais novo, mostrando tudo', () => {
    const d = porDia(lista)
    expect(d.map(x => [x.data, x.total, x.itens.length])).toEqual([['2027-01-08', -8900, 1], ['2027-01-05', 65000, 4]])
  })
  it('monta o resumo para o WhatsApp', () => {
    expect(resumoWhatsApp('Mídia', 'Janeiro', 56100, lista)).toContain('• Repasses')
  })
})
