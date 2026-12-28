import { describe, expect, it } from 'vitest'
import { emArvore } from './ligados'
import type { Equipamento } from './tipos'

const e = (id: string, anexado_a: string | null = null) => ({ id, nome: id, anexado_a }) as Equipamento
const todos = [e('camera'), e('cabo', 'camera'), e('controle', 'camera'), e('tripe')]

describe('itens ligados', () => {
  it('ficam dentro do principal', () => {
    const a = emArvore(todos, todos)
    expect(a.raizes.map(x => x.id)).toEqual(['camera', 'tripe'])
    expect(a.dentro('camera').map(x => x.id)).toEqual(['cabo', 'controle'])
  })
  it('na busca, o ligado sem o principal aparece sozinho', () => {
    expect(emArvore([todos[1]], todos).raizes.map(x => x.id)).toEqual(['cabo'])
  })
})
