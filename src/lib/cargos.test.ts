import { describe, expect, it } from 'vitest'
import { cargosQuePossoDar, marcarCargo } from './cargos'

describe('cargos que posso dar', () => {
  it('só os abaixo do meu, menos o coordenador geral', () => {
    expect(cargosQuePossoDar('admin', 'coordenador')).toContain('pastor')
    expect(cargosQuePossoDar('admin', 'pastor')).not.toContain('pastor')
    expect(cargosQuePossoDar('admin')).toEqual(['editor', 'leitor'])
    expect(cargosQuePossoDar('editor')).toEqual(['leitor'])
    expect(cargosQuePossoDar('leitor')).toEqual([])
  })
})

describe('marcar vários cargos', () => {
  it('soma os do ministério e isola liderado e cargo geral', () => {
    expect(marcarCargo(['leitor'], 'admin')).toEqual(['admin'])
    expect(marcarCargo(['admin'], 'tesoureiro')).toEqual(['admin', 'tesoureiro'])
    expect(marcarCargo(['admin', 'tesoureiro'], 'pastor')).toEqual(['pastor'])
    expect(marcarCargo(['pastor'], 'editor')).toEqual(['editor'])
    expect(marcarCargo(['editor'], 'editor')).toEqual(['leitor'])
  })
})
