import { describe, it, expect } from 'vitest'
import { lerOrcamentoCSV } from './importarOrcamento'

describe('orçamento por CSV', () => {
  it('lê pasta, item, quantidade, valor, link e comprado', () => {
    const r = lerOrcamentoCSV('pasta;item;quantidade;valor unitário;link;comprado\nPilhas;Pilha AA;2;23,55;https://exemplo.com/a;sim\n\n;Fita;;;;')
    expect(r.erros).toEqual([])
    expect(r.itens).toEqual([
      { grupo: 'Pilhas', descricao: 'Pilha AA', quantidade: 2, valor_unit_centavos: 2355, link: 'https://exemplo.com/a', comprado: true },
      { grupo: null, descricao: 'Fita', quantidade: 1, valor_unit_centavos: 0, link: null, comprado: false },
    ])
  })
  it('aponta a linha com erro e o arquivo sem a coluna item', () => {
    expect(lerOrcamentoCSV('item;quantidade\nCabo;zero').erros).toEqual(['Linha 2: quantidade inválida.'])
    expect(lerOrcamentoCSV('a;b\n1;2').erros[0]).toContain('coluna "item"')
  })
})
