import { describe, it, expect } from 'vitest'
import { converterLinha, lerCSV, mapearColunas, neutralizarFormula, paraCSV } from './csv'
import { linkWhatsApp, ordenarItens, textoWhatsApp, totais, type ItemOrcamento, type Orcamento } from './orcamento'

describe('lerCSV', () => {
  it('dado ponto e vírgula, aspas, quebra de linha dentro do campo e CRLF, quando lê, então separa certo', () => {
    const r = lerCSV('\uFEFFNome;Obs\r\n"Câmera; Sony";"linha1\nlinha2"\r\nCabo;"diz ""oi"""\r\n')
    expect(r).toEqual([['Nome', 'Obs'], ['Câmera; Sony', 'linha1\nlinha2'], ['Cabo', 'diz "oi"']])
  })
  it('dado vírgula ou tab, quando lê, então detecta o separador; ignora linhas vazias', () => {
    expect(lerCSV('a,b\n1,2\n\n3,4')).toEqual([['a', 'b'], ['1', '2'], ['3', '4']])
    expect(lerCSV('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']])
  })
  it('dado arquivo vazio, então não há linhas', () => {
    expect(lerCSV('')).toEqual([])
  })
})

describe('paraCSV', () => {
  it('dado texto com fórmula, quando exporta, então neutraliza; números negativos e ponto e vírgula seguem corretos', () => {
    expect(neutralizarFormula('=SOMA(A1)')).toBe("'=SOMA(A1)")
    expect(neutralizarFormula('@cmd')).toBe("'@cmd")
    expect(neutralizarFormula('-5')).toBe('-5')
    expect(neutralizarFormula('-cmd')).toBe("'-cmd")
    expect(neutralizarFormula('Câmera')).toBe('Câmera')
    expect(paraCSV([['a;b', '=1+1', 'x"y']])).toBe('\uFEFF"a;b";\'=1+1;"x""y"\r\n')
  })
  it('dado o que exportamos, quando relemos, então volta igual (ida e volta)', () => {
    const linhas = [['Nome', 'Obs'], ['Câmera; "Sony"', 'a\nb']]
    expect(lerCSV(paraCSV(linhas))).toEqual(linhas)
  })
})

describe('importação da planilha antiga', () => {
  const cab = ['Código', 'Equipamento', 'Categoria', 'Marca', 'Nº de série', 'Valor (R$)', 'Estado', 'Qtd', 'Obs']
  it('dado cabeçalhos em português com acento, quando mapeia, então acha os campos', () => {
    const m = mapearColunas(['Etiqueta', 'Item', 'N. Série', 'Preço', 'Condição', 'Localização'])
    expect(m).toEqual({ codigo: 0, nome: 1, numero_serie: 2, valor: 3, conservacao: 4, local: 5 })
  })
  it('dado linha completa, quando converte, então vira patrimônio com o código MID já impresso', () => {
    const m = mapearColunas(cab)
    const r = converterLinha(['MID-0014', 'Câmera Sony', 'Vídeo', 'Sony', 'SN1', '12.500,00', 'Bom', '1', ''], m, 'MID', 2)
    expect(r.item).toMatchObject({ tipo: 'patrimonio', codigo: 'MID-0014', nome: 'Câmera Sony', valor_centavos: 1250000, conservacao: 'bom', quantidade: 1 })
  })
  it('dado só o número, quando converte, então completa com a sigla e zeros', () => {
    expect(converterLinha(['14', 'Mesa'], mapearColunas(cab), 'MID', 2).item?.codigo).toBe('MID-0014')
  })
  it('dado sem código e quantidade maior que 1, então vira consumível', () => {
    const r = converterLinha(['', 'Cabo XLR', '', '', '', '45,00', '', '8', ''], mapearColunas(cab), 'MID', 3)
    expect(r.item).toMatchObject({ tipo: 'consumivel', codigo: null, quantidade: 8, valor_centavos: 4500 })
  })
  it('dado linha inválida, quando converte, então explica o motivo', () => {
    const m = mapearColunas(cab)
    expect(converterLinha(['MID-1', '', ''], m, 'MID', 2).erro).toBe('Sem nome')
    expect(converterLinha(['LOU-0001', 'X'], m, 'MID', 2).erro).toMatch(/não é da sigla MID/)
    expect(converterLinha(['???', 'X'], m, 'MID', 2).erro).toMatch(/Código inválido/)
    expect(converterLinha(['', 'X', '', '', '', 'abc'], m, 'MID', 2).erro).toMatch(/Valor inválido/)
    expect(converterLinha(['', 'X', '', '', '', '', '', '-3'], m, 'MID', 2).erro).toMatch(/Quantidade inválida/)
  })
  it('dado estado em texto livre, então classifica; desconhecido vira "não informado"', () => {
    const m = mapearColunas(cab)
    const est = (t: string) => converterLinha(['', 'X', '', '', '', '', t], m, 'MID', 2).item?.conservacao
    expect([est('Ruim'), est('Quebrado'), est('Razoável'), est('Novo'), est('?')]).toEqual(['danificado', 'danificado', 'regular', 'novo', 'nao_informado'])
  })
})

const item = (o: Partial<ItemOrcamento>): ItemOrcamento => ({ id: 'x', orcamento_id: 'o', origem: 'compra', equipamento_id: null, descricao: 'Item', quantidade: 1, valor_unit_centavos: 0, prioridade: 'media', link: null, comprado: false, ...o })

describe('orçamento', () => {
  const itens = [
    item({ id: '1', descricao: 'Microfone', quantidade: 2, valor_unit_centavos: 50000, prioridade: 'alta' }),
    item({ id: '2', descricao: 'Cabo', quantidade: 4, valor_unit_centavos: 2500, comprado: true }),
    item({ id: '3', descricao: 'Câmera', origem: 'estoque', quantidade: 1, valor_unit_centavos: 900000 }),
  ]
  it('dado itens, quando totaliza, então o estoque não entra no gasto', () => {
    expect(totais(itens)).toEqual({ total: 110000, pago: 10000, faltaComprar: 100000, estoque: 900000, itensComprar: 2, itensComprados: 1 })
  })
  it('dado itens, quando ordena, então pendentes primeiro, por prioridade', () => {
    expect(ordenarItens(itens).map(i => i.id)).toEqual(['1', '3', '2'])
  })
  it('dado orçamento, quando monta o WhatsApp, então traz itens, total e link codificado', () => {
    const o: Orcamento = { id: 'o', nome: 'Natal', data_projeto: '2026-12-24', responsavel_id: null, status: 'aprovado', observacoes: null }
    const t = textoWhatsApp(o, itens, 'Mídia')
    expect(t).toContain('*🛒 Natal* · Mídia')
    expect(t).toContain('Data: 24/12/2026')
    expect(t).toContain('2× Microfone')
    expect(t).toContain('(do estoque)')
    expect(t).toMatch(/Total a gastar:\* R\$\s1\.100,00/)
    expect(linkWhatsApp('a b&c')).toBe('https://wa.me/?text=a%20b%26c')
  })
})

describe('planilha da versão 1.x (colunas ID, Número patrimonial, ID do item principal)', () => {
  const csv = 'ID,Equipamento,Categoria,Quantidade,Número patrimonial,Conservação,Link,Observações,ID do item principal,URL da foto\r\n' +
    'a1,Projetor Teste,Vídeo,1,MID-0007,Bom,,,,\r\n' +
    'a2,Cabo do projetor,Cabos,1,,Regular,https://exemplo.com/x,,a1,\r\n' +
    'a3,Cabo P2,Cabos,4,,Bom,,,,\r\n'
  it('usa Número patrimonial como etiqueta e ID como identificador antigo', () => {
    const l = lerCSV(csv); const mapa = mapearColunas(l[0])
    const itens = l.slice(1).map((r, i) => converterLinha(r, mapa, 'MID', i + 2).item!)
    expect(itens[0]).toMatchObject({ codigo: 'MID-0007', legadoId: 'a1', principal: null, tipo: 'patrimonio' })
    expect(itens[1]).toMatchObject({ codigo: null, legadoId: 'a2', principal: 'a1', conservacao: 'regular', link: 'https://exemplo.com/x' })
    expect(itens[2]).toMatchObject({ tipo: 'consumivel', quantidade: 4, codigo: null })
  })
})
