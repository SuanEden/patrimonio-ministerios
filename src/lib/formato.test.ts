import { describe, it, expect } from 'vitest'
import { combinaBusca, emAtraso, estadoGarantia, estadoManutencao, estoqueBaixo, lerValor, moeda, nomeSeguro, dataBR, tamanhoLegivel, centavosParaTexto } from './formato'
import type { Equipamento } from './tipos'

const base: Equipamento = {
  id: '1', ministerio_id: 'm', tipo: 'patrimonio', codigo: 'MID-0014', nome: 'Câmera Sony', categoria: 'Vídeo', marca: 'Sony',
  modelo: 'FX3', numero_serie: 'SN123', conservacao: 'bom', situacao: 'disponivel', local: 'Sala de mídia', anexado_a: null,
  quantidade: 1, quantidade_minima: null, valor_centavos: 1500000, foto_path: null, link: null, observacoes: null,
  data_compra: null, garantia_ate: null, manutencao_cada_dias: null, ultima_manutencao: null, emprestavel: false,
}

describe('garantia', () => {
  const hoje = new Date(2026, 11, 21) // 21/12/2026, horário local
  it('dado garantia em 10 dias, quando calcula, então avisa que está vencendo', () => {
    expect(estadoGarantia('2027-12-31', hoje).tipo).toBe('vigente')
    expect(estadoGarantia('2026-12-31', hoje)).toEqual({ tipo: 'vencendo', dias: 10 })
  })
  it('dado garantia que vence hoje, então ainda vale (0 dias)', () => {
    expect(estadoGarantia('2026-12-21', hoje)).toEqual({ tipo: 'vencendo', dias: 0 })
  })
  it('dado garantia de ontem, então está vencida', () => {
    expect(estadoGarantia('2026-12-20', hoje)).toEqual({ tipo: 'vencida', dias: -1 })
  })
  it('dado exatamente 30 dias, então avisa; com 31, não', () => {
    expect(estadoGarantia('2027-01-20', hoje).tipo).toBe('vencendo')
    expect(estadoGarantia('2027-01-21', hoje).tipo).toBe('vigente')
  })
  it('dado sem data, então é "sem garantia"', () => {
    expect(estadoGarantia(null, hoje)).toEqual({ tipo: 'sem', dias: null })
  })
  it('dado mudança de horário de verão, então os dias não se deslocam', () => {
    expect(estadoGarantia('2027-03-01', new Date(2027, 1, 1)).dias).toBe(28)
  })
})

describe('busca global', () => {
  it('dado palavra sem acento, quando busca "camera", então acha "Câmera"', () => {
    expect(combinaBusca(base, 'camera')).toBe(true)
  })
  it('dado várias palavras em campos diferentes, quando busca, então exige todas', () => {
    expect(combinaBusca(base, 'sony sala')).toBe(true)
    expect(combinaBusca(base, 'sony louvor')).toBe(false)
  })
  it('dado código ou número de série, quando busca, então acha', () => {
    expect(combinaBusca(base, 'mid-0014')).toBe(true)
    expect(combinaBusca(base, 'sn123')).toBe(true)
  })
  it('dado busca vazia, então mostra tudo', () => {
    expect(combinaBusca(base, '   ')).toBe(true)
  })
})

describe('valores', () => {
  it('dado texto em formatos brasileiros e simples, quando lê, então vira centavos', () => {
    expect(lerValor('1.234,56')).toBe(123456)
    expect(lerValor('R$ 15,5')).toBe(1550)
    expect(lerValor('1234.56')).toBe(123456)
    expect(lerValor('10')).toBe(1000)
    expect(lerValor('')).toBeNull()
  })
  it('dado texto inválido ou com mais de 2 casas, quando lê, então é NaN', () => {
    expect(lerValor('abc')).toBeNaN()
    expect(lerValor('-5')).toBeNaN()
    expect(lerValor('1,234')).toBeNaN()
  })
  it('dado 0,29 e 1,15, quando lê, então não perde centavo por ponto flutuante', () => {
    expect(lerValor('0,29')).toBe(29)
    expect(lerValor('1,15')).toBe(115)
  })
  it('formata moeda, data e tamanho', () => {
    expect(moeda(150000).replace(/\s/g, ' ')).toBe('R$ 1.500,00')
    expect(moeda(null)).toBe('—')
    expect(dataBR('2026-12-05')).toBe('05/12/2026')
    expect(tamanhoLegivel(512)).toBe('512 B')
    expect(tamanhoLegivel(150 * 1024)).toBe('150 KB')
    expect(tamanhoLegivel(2.5 * 1024 * 1024)).toBe('2,5 MB')
    expect(centavosParaTexto(123456)).toBe('1234,56')
  })
})

describe('estoque e arquivos', () => {
  it('dado consumível no mínimo ou abaixo, então está baixo; patrimônio nunca', () => {
    expect(estoqueBaixo({ ...base, tipo: 'consumivel', quantidade: 2, quantidade_minima: 2 })).toBe(true)
    expect(estoqueBaixo({ ...base, tipo: 'consumivel', quantidade: 3, quantidade_minima: 2 })).toBe(false)
    expect(estoqueBaixo({ ...base, tipo: 'consumivel', quantidade: 0, quantidade_minima: null })).toBe(false)
    expect(estoqueBaixo({ ...base, quantidade: 1, quantidade_minima: 5 })).toBe(false)
  })
  it('dado nome de arquivo com acento, espaço e caminho malicioso, então vira nome seguro', () => {
    expect(nomeSeguro('Nota Fiscal – Câmera.PDF')).toBe('nota-fiscal-camera.pdf')
    expect(nomeSeguro('../../etc/passwd')).toBe('passwd')
    expect(nomeSeguro('.pdf')).toBe('pdf')
    expect(nomeSeguro('***.jpg')).toBe('arquivo.jpg')
  })
})

describe('manutenção programada', () => {
  it('dado prazo de 1 mês, quando faltam mais de 7 dias, então ainda está em dia', () => {
    const e = { manutencao_cada_dias: 30, data_compra: null }
    expect(estadoManutencao({ ...e, ultima_manutencao: '2026-12-20' }, new Date(2026, 11, 30)).tipo).toBe('ok')
    expect(estadoManutencao({ ...e, ultima_manutencao: '2026-12-07' }, new Date(2026, 11, 30)).tipo).toBe('vencendo')
  })
  const hoje = new Date(2026, 11, 21)
  it('dado revisão a cada 180 dias, quando calcula, então soma à última manutenção e avisa', () => {
    expect(estadoManutencao({ manutencao_cada_dias: 180, ultima_manutencao: '2026-06-28', data_compra: null }, hoje)).toEqual({ tipo: 'vencendo', dias: 4, proxima: '2026-12-25' })
  })
  it('dado sem última manutenção, quando calcula, então usa a data da compra', () => {
    expect(estadoManutencao({ manutencao_cada_dias: 30, ultima_manutencao: null, data_compra: '2026-12-01' }, hoje).proxima).toBe('2026-12-31')
  })
  it('dado prazo vencido, então está atrasada; dado longe, então ok', () => {
    expect(estadoManutencao({ manutencao_cada_dias: 10, ultima_manutencao: '2026-12-01', data_compra: null }, hoje).tipo).toBe('vencida')
    expect(estadoManutencao({ manutencao_cada_dias: 365, ultima_manutencao: '2026-12-01', data_compra: null }, hoje).tipo).toBe('ok')
  })
  it('dado sem intervalo ou sem data base, então não alerta', () => {
    expect(estadoManutencao({ manutencao_cada_dias: null, ultima_manutencao: '2026-01-01', data_compra: null }, hoje).tipo).toBe('sem')
    expect(estadoManutencao({ manutencao_cada_dias: 30, ultima_manutencao: null, data_compra: null }, hoje).tipo).toBe('sem')
  })
})

describe('atraso de devolução', () => {
  const agora = new Date(2026, 11, 21, 10, 0)
  it('dado previsão para hoje, então ainda não está em atraso', () => {
    expect(emAtraso(new Date(2026, 11, 21, 23, 59).toISOString(), agora)).toBe(false)
  })
  it('dado previsão de ontem, então está em atraso; sem previsão, nunca', () => {
    expect(emAtraso(new Date(2026, 11, 20, 12, 0).toISOString(), agora)).toBe(true)
    expect(emAtraso(null, agora)).toBe(false)
  })
})
