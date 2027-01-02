import { describe, expect, it } from 'vitest'
import { NOVIDADES, separarNovidades } from './novidades'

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
