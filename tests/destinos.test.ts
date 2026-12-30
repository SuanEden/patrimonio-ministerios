import { describe, expect, it } from 'vitest'
import { detectar, lerMembros, lerNomes } from '../src/lib/destinos'

describe('destino da planilha', () => {
  it('reconhece cada tipo pelas colunas', () => {
    expect(detectar(['Nome', 'Etiqueta', 'Valor'], 'a.csv')).toBe('estoque')
    expect(detectar(['Local'], 'a.csv')).toBe('locais')
    expect(detectar(['Nome', 'E-mail', 'Cargo'], 'a.csv')).toBe('membros')
    expect(detectar(['Ministério', 'Sigla'], 'a.csv')).toBe('ministerios')
    expect(detectar(['Nome', 'Categoria', 'Local'], 'a.csv')).toBe('estoque')
  })
  it('lê membros com o cargo e ignora linha sem nome', () => {
    const m = lerMembros([['Nome', 'Email', 'Cargo'], ['Pessoa Um', 'UM@exemplo.test', 'Coordenador'], ['', '', ''], ['Pessoa Dois', 'x', 'Líder']])
    expect(m.map(x => [x.nome, x.email, x.papel])).toEqual([['Pessoa Um', 'um@exemplo.test', 'editor'], ['Pessoa Dois', null, 'admin']])
  })
  it('não repete locais', () => {
    expect(lerNomes([['Local'], ['Templo'], ['templo'], ['Depósito']], 'local')).toEqual(['Templo', 'Depósito'])
  })
})
