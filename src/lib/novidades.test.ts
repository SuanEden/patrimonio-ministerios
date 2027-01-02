import { describe, expect, it } from 'vitest'
import { NOVIDADES, separarNovidades } from './novidades'
import { porUltimosMeses } from './caixa'

describe('novidades da versão', () => {
  it('mostra só o que a pessoa ainda não viu', () => {
    const { novas, antigas } = separarNovidades('6.2.0')
    expect(novas.every(n => !['6.2.0', '6.0.0'].includes(n.v))).toBe(true)
    expect(antigas.map(n => n.v)).toContain('6.2.0')
  })
  it('não repete nada para quem já está na última com novidades', () => {
    expect(separarNovidades(NOVIDADES[0].v).novas).toEqual([])
  })
  it('compara os números, não o texto', () => {
    expect(separarNovidades('6.9.0', [{ v: '6.10.0', titulo: 'x', itens: [] }]).novas).toHaveLength(1)
  })
})

describe('gráfico do caixa', () => {
  it('soma cada mês e atravessa a virada do ano', () => {
    const l = (data: string, tipo: 'entrada' | 'gasto', valor: number) => ({ id: data + tipo, tipo, valor_centavos: valor, descricao: '', categoria: null, data, comprovante: null, estorno_de: null, autor: null, criado_em: data })
    const r = porUltimosMeses([l('2026-12-30', 'entrada', 500), l('2027-01-02', 'gasto', 80)], '2027-01', 3)
    expect(r.map(m => [m.mes, m.entrou, m.saiu])).toEqual([['2026-11', 0, 0], ['2026-12', 500, 0], ['2027-01', 0, 80]])
  })
})
