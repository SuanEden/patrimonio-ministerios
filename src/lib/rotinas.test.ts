import { describe, expect, it } from 'vitest'
import { secoesDe, sugestoes, validade } from './rotinas'

describe('rotinas', () => {
  it('abre as seções de cada ministério', () => {
    expect(secoesDe('Cozinha')).toEqual(['compra', 'validade', 'conferencia'])
    expect(secoesDe('Família')[0]).toBe('visita')
    expect(secoesDe('Obreiros')[0]).toBe('ocorrencia')
    expect(sugestoes('Mídia')).toContain('Internet funcionando')
    expect(sugestoes('Mídia').join()).not.toContain('icrofone')
  })
  it('avisa o que venceu ou vence em até 15 dias', () => {
    expect(['2027-01-09', '2027-01-20', '2027-03-01'].map(d => validade(d, '2027-01-10'))).toEqual(['vencido', 'vencendo', 'ok'])
  })
})
