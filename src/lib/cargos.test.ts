import { describe, expect, it } from 'vitest'
import { cargosQuePossoDar } from './cargos'

describe('cargos que posso dar', () => {
  it('só os abaixo do meu, menos o coordenador geral', () => {
    expect(cargosQuePossoDar('admin', 'coordenador')).toContain('pastor')
    expect(cargosQuePossoDar('admin', 'pastor')).not.toContain('pastor')
    expect(cargosQuePossoDar('admin')).toEqual(['editor', 'leitor'])
    expect(cargosQuePossoDar('editor')).toEqual(['leitor'])
    expect(cargosQuePossoDar('leitor')).toEqual([])
  })
})
