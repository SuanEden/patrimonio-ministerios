import { describe, expect, it } from 'vitest'
import { iniciais, quemEstaCom } from './comQuem'
import type { Emprestimo, Equipamento, Membro } from './tipos'

const x = (equipamento_id: string, membro_id: string, devolucao_prevista: string | null) => ({ equipamento_id, membro_id, devolucao_prevista }) as Emprestimo

describe('com quem está', () => {
  it('junta por pessoa, atrasados primeiro', () => {
    const r = quemEstaCom([x('1', 'a', null), x('2', 'b', '2020-01-01'), x('3', 'a', null)],
      [{ id: '1', nome: 'Câmera' }] as Equipamento[], [{ id: 'a', nome: 'Ana' }, { id: 'b', nome: 'Bruno' }] as Membro[])
    expect(r.map(p => [p.nome, p.itens.length, p.atrasado])).toEqual([['Bruno', 1, true], ['Ana', 2, false]])
    expect(iniciais('Ana (exemplo) Lima')).toBe('AL')
  })
})
