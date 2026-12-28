import { describe, expect, it } from 'vitest'
import { alternarFuncao, separarFuncoes, sugerirFuncoes } from './funcoes'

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

describe('várias funções', () => {
  it('separa, marca e desmarca', () => {
    expect(separarFuncoes(' Câmera, Áudio,,Câmera ')).toEqual(['Câmera', 'Áudio'])
    expect(alternarFuncao('Câmera', 'Áudio')).toBe('Câmera, Áudio')
    expect(alternarFuncao('Câmera, Áudio', 'Câmera')).toBe('Áudio')
  })
})
