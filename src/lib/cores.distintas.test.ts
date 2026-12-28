import { describe, expect, it } from 'vitest'
import { coresDistintas } from './cores'

describe('cores do gráfico', () => {
  it('não repete cor entre grupos', () => {
    const c = coresDistintas(['Vídeo', 'Energia', 'Cabos', 'Mobiliário', 'Som', 'Acessórios', 'Computadores'])
    expect(new Set(c).size).toBe(c.length)
  })
})
