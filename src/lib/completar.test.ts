import { describe, expect, it } from 'vitest'
import { incompletos, mudancas, sugerirCategoria } from './completar'
import type { Equipamento } from './tipos'

const item = (o: Partial<Equipamento>) => ({ situacao: 'disponivel', categoria: 'Áudio', valor_centavos: 100, local: 'Sala', foto_path: 'f', ...o }) as Equipamento

describe('completar cadastro', () => {
  it('lista só o que tem algo faltando e não foi baixado', () => {
    const itens = [item({}), item({ valor_centavos: null }), item({ local: null }), item({ foto_path: null, situacao: 'baixado' })]
    expect(incompletos(itens)).toHaveLength(2)
  })
  it('aceita valor zero, ignora vazio e recusa texto', () => {
    expect(mudancas({ valor: '0', local: '  ' }).dados).toEqual({ valor_centavos: 0 })
    expect(mudancas({ valor: '1.234,50', local: ' Altar ' }).dados).toEqual({ valor_centavos: 123450, local: 'Altar' })
    expect(mudancas({ valor: 'abc' }).erro).toBeTruthy()
  })
  it('sugere categoria pelo nome, sem inventar quando não sabe', () => {
    expect(sugerirCategoria('Cabo de microfone 5m')).toBe('Cabos')
    expect(sugerirCategoria('Câmera Canon')).toBe('Vídeo')
    expect(sugerirCategoria('Mesa de som')).toBe('Áudio')
    expect(sugerirCategoria('Tripé de câmera')).toBe('Acessórios')
    expect(sugerirCategoria('Cadeira')).toBeNull()
  })
})
