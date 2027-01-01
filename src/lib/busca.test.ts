import { describe, expect, it } from 'vitest'
import { buscarTudo } from './busca'
import type { Equipamento, Membro } from './tipos'

describe('busca única', () => {
  const itens = [{ id: 'i', nome: 'Microfone Sem Fio', codigo: 'LOU-0001', local: 'Palco', categoria: null, marca: null, modelo: null, numero_serie: null }] as unknown as Equipamento[]
  const membros = [{ id: 'p', nome: 'Márcia Exemplo', ativo: true, funcao: 'Vocal' }, { id: 'x', nome: 'Marcos', ativo: false }] as Membro[]
  it('acha pessoa sem acento, evento, culto fixo e item', () => {
    expect(buscarTudo('marc', itens, membros, []).map(a => a.id)).toEqual(['p'])
    expect(buscarTudo('micro', itens, membros, []).map(a => a.tipo)).toEqual(['item'])
    const fixos = [{ nome: 'Santa Ceia', inicio: new Date(2027, 0, 17, 18) }]
    expect(buscarTudo('ceia', itens, membros, [], fixos).map(a => a.titulo)).toEqual(['Santa Ceia'])
    expect(buscarTudo(' ', itens, membros, [], fixos)).toEqual([])
  })
})
