import { describe, expect, it } from 'vitest'
import { cultosFixos, postosDe } from './agenda'

describe('agenda', () => {
  it('cria os cultos fixos de cada dia da semana', () => {
    const janeiro = cultosFixos(new Date(2027, 0, 1), 31)
    expect(janeiro.filter(c => c.inicio.getDay() === 0).map(c => [c.inicio.getDate(), c.nome])).toEqual([[3, 'Missões'], [10, 'Família'], [17, 'Santa Ceia'], [24, 'Juventude ou Celebração'], [31, 'Culto Especial']])
    expect(janeiro.find(c => c.nome === 'Oração')!.inicio).toEqual(new Date(2027, 0, 4, 19, 30))
    expect(janeiro.find(c => c.nome === 'Culto de Ensino')!.inicio).toEqual(new Date(2027, 0, 7, 19, 30))
  })
  it('abre os postos conforme o ministério e o dia', () => {
    expect(postosDe('Obreiros', 'Oração', '2027-01-04T19:30:00')).toEqual([{ nome: 'Portaria', vagas: 1 }])
    expect(postosDe('Obreiros', 'Missões', '2027-01-03T18:00:00').map(p => p.nome)).toEqual(['Portaria frente', 'Portaria lateral', 'Recolhimento de dízimo'])
    expect(postosDe('Juventude', 'Culto', '2027-01-24T18:00:00').reduce((n, p) => n + p.vagas!, 0)).toBe(22)
    expect(postosDe('Juventude', 'Ensaio', '2027-01-09T18:00:00')).toEqual([])
    expect(postosDe('Louvor', 'Culto', '2027-01-03T18:00:00')).toEqual([])
  })
})
