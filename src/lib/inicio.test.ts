import { describe, expect, it } from 'vitest'
import { agendaProxima, passos } from './inicio'

describe('início', () => {
  it('junta eventos marcados e cultos fixos, sem repetir', () => {
    const l = agendaProxima([{ id: 'e', nome: 'Missões especiais', inicio: new Date(2027, 0, 3, 18).toISOString(), recado: null, escalas: [] }], new Date(2027, 0, 1, 12))
    expect(l.map(x => [x.id, x.nome])).toEqual([['e', 'Missões especiais'], ['', 'Oração'], ['', 'Culto de Ensino']])
  })
  it('o guia muda com o cargo', () => {
    expect(passos(true, true)[0]).toContain('Membros')
    expect(passos(false, false)[1]).toContain('Vou')
  })
})
