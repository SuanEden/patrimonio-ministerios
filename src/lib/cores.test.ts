import { describe, expect, it } from 'vitest'
import { corDe } from './cores'

describe('cor por categoria', () => {
  it('é estável e ignora caixa e espaços', () => {
    expect(corDe('Vídeo')).toBe(corDe(' vídeo '))
    expect(corDe(null)).toBe('#94a3b8')
  })
})
