import { describe, expect, it } from 'vitest'
import { partes, type ItemOrcamento } from './orcamento'

const i = (descricao: string, valor: number, origem: ItemOrcamento['origem'] = 'compra', grupo = '') =>
  ({ descricao, quantidade: 1, valor_unit_centavos: valor, origem, grupo, prioridade: 'media' }) as ItemOrcamento

describe('partes do orçamento', () => {
  it('soma por pasta, ignora o estoque e junta o resto em Outros', () => {
    expect(partes([i('a', 100, 'compra', 'Som'), i('b', 50, 'compra', 'Som'), i('c', 999, 'estoque'), i('d', 10)], 'grupo'))
      .toEqual([{ nome: 'Som', valor: 150 }, { nome: 'Sem pasta', valor: 10 }])
    expect(partes([i('a', 5), i('b', 4), i('c', 3), i('d', 2)], 'item', 3))
      .toEqual([{ nome: 'a', valor: 5 }, { nome: 'b', valor: 4 }, { nome: 'Outros', valor: 5 }])
  })
})
