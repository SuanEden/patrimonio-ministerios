import { describe, expect, it } from 'vitest'
import { diasDoMes, isoDe } from './calendario'

describe('calendário', () => {
  it('monta o mês com os dias vazios do começo', () => {
    const d = diasDoMes(2026, 11) // dezembro de 2026 começa numa terça
    expect(d.slice(0, 3)).toEqual([null, null, '2026-12-01'])
    expect(d.at(-1)).toBe('2026-12-31')
  })
  it('respeita ano bissexto e virada de ano', () => {
    expect(diasDoMes(2028, 1).at(-1)).toBe('2028-02-29')
    expect(isoDe(2026, 12, 1)).toBe('2027-01-01')
  })
})
