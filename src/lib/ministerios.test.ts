import { describe, it, expect } from 'vitest'
import { MINISTERIOS_PADRAO, semRepetir, siglaLivre } from './ministerios'

describe('ministérios', () => {
  it('não sugere o que já existe, mesmo sem acento', () => {
    expect(semRepetir(MINISTERIOS_PADRAO, ['midia', 'Ministério de Louvor'])).toEqual(['Infantil', 'Jovens e Adolescentes', 'Obreiros', 'Zeladoria', 'Cozinha', 'Família', 'Financeiro', 'Coordenação'])
  })
  it('cria sigla a partir do nome e evita repetida', () => {
    expect(siglaLivre('Limpeza', [])).toBe('LIM')
    expect(siglaLivre('Mídia', ['MID'])).toBe('MII')
    expect(siglaLivre('X', [])).toBe('')
  })
})
