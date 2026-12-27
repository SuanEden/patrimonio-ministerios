import { describe, expect, it } from 'vitest'
import { exigePatrimonio, faltaPatrimoniar, sugerirNomes } from './equipamentos'
import { estadoLimpeza } from './formato'
import type { Equipamento } from './tipos'

const e = (x: Partial<Equipamento>) => ({ tipo: 'patrimonio', situacao: 'disponivel', codigo: 'MID-0001', foto_path: 'a.jpg', valor_centavos: 20000, ...x }) as Equipamento

describe('regra do patrimônio', () => {
  it('vale a partir de R$ 100', () => {
    expect([exigePatrimonio(9999), exigePatrimonio(10000), exigePatrimonio(null), exigePatrimonio(NaN)]).toEqual([false, true, false, false])
  })
  it('aponta quem está sem etiqueta ou foto, menos os baixados e os baratos', () => {
    const l = [e({}), e({ codigo: null }), e({ foto_path: null }), e({ tipo: 'consumivel', codigo: null }), e({ foto_path: null, situacao: 'baixado' }), e({ foto_path: null, valor_centavos: 500 })]
    expect(faltaPatrimoniar(l)).toHaveLength(3)
  })
  it('sugere os nomes já usados primeiro e filtra pelo texto', () => {
    expect(sugerirNomes(['Câmera PTZ'], '')[0]).toBe('Câmera PTZ')
    expect(sugerirNomes([], 'cabo')).toEqual(['Cabo HDMI', 'Cabo XLR', 'Cabo P10'])
  })
})

describe('limpeza', () => {
  it('conta desde a última limpeza ou desde o cadastro', () => {
    const hoje = new Date(2026, 11, 27)
    expect(estadoLimpeza(e({ limpeza_cada_dias: 30, ultima_limpeza: '2026-11-24' }), hoje).dias).toBe(-3)
    expect(estadoLimpeza(e({ limpeza_cada_dias: 30, criado_em: '2026-12-20T10:00:00Z' }), hoje).dias).toBe(23)
    expect(estadoLimpeza(e({}), hoje).tipo).toBe('sem')
  })
})
