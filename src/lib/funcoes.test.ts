import { describe, expect, it } from 'vitest'
import { sugerirFuncoes } from './funcoes'

describe('funções sugeridas', () => {
  it('escolhe pelo ministério e põe as já usadas primeiro, sem repetir', () => {
    const l = sugerirFuncoes('Mídia', ['Drone', 'Câmera', null])
    expect(l.slice(0, 3)).toEqual(['Drone', 'Câmera', 'Corte ao vivo'])
    expect(l.filter(f => f === 'Câmera')).toHaveLength(1)
  })
  it('ministério novo recebe as gerais', () => {
    expect(sugerirFuncoes('Casais', [])).toContain('Secretário(a)')
  })
})
