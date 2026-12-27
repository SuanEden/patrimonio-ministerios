// Importação de orçamento por CSV. Provisória: para tirar, apague este arquivo, o teste,
// telas/ImportarOrcamento.tsx e a linha <ImportarOrcamento /> em telas/Orcamentos.tsx.
import { lerCSV } from './csv'
import { lerValor } from './formato'

export interface LinhaOrcamento { grupo: string | null; descricao: string; quantidade: number; valor_unit_centavos: number; link: string | null; comprado: boolean }

const limpo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/r\$|[()]/g, '').trim()

export function lerOrcamentoCSV(texto: string): { itens: LinhaOrcamento[]; erros: string[] } {
  const [cabecalho = [], ...linhas] = lerCSV(texto)
  const nomes = cabecalho.map(limpo)
  const col = (...opcoes: string[]) => nomes.findIndex(n => opcoes.includes(n))
  const c = {
    grupo: col('pasta', 'categoria', 'grupo'), item: col('item', 'descricao', 'nome'), qtd: col('quantidade', 'qtd'),
    valor: col('valor unitario', 'valor', 'preco'), link: col('link', 'url'), comprado: col('comprado'),
  }
  if (c.item < 0) return { itens: [], erros: ['A primeira linha precisa ter a coluna "item".'] }
  const itens: LinhaOrcamento[] = []
  const erros: string[] = []
  linhas.forEach((l, i) => {
    const pega = (n: number) => (n < 0 ? '' : (l[n] ?? '').trim())
    if (l.every(x => !x.trim())) return
    const descricao = pega(c.item).slice(0, 160)
    const quantidade = pega(c.qtd) ? Number(pega(c.qtd)) : 1
    const valor = lerValor(pega(c.valor)) ?? 0
    const link = pega(c.link)
    const problema = !descricao ? 'sem o nome do item' : !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100000 ? 'quantidade inválida'
      : Number.isNaN(valor) ? 'valor inválido' : link && !/^https?:\/\/\S+$/i.test(link) ? 'link inválido' : ''
    if (problema) return void erros.push(`Linha ${i + 2}: ${problema}.`)
    itens.push({ grupo: pega(c.grupo).slice(0, 60) || null, descricao, quantidade, valor_unit_centavos: valor, link: link || null, comprado: ['sim', 's', 'x'].includes(limpo(pega(c.comprado))) })
  })
  return { itens, erros }
}
