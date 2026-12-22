import { lerEtiqueta } from './etiqueta'
import { lerValor, semAcento } from './formato'
import type { Conservacao } from './tipos'

/** Lê CSV com BOM, aspas, vírgula/ponto e vírgula/tab e quebras de linha do Windows. */
export function lerCSV(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '')
  const primeira = t.split(/\r?\n/, 1)[0] ?? ''
  const sep = [';', '\t', ','].map(c => [c, primeira.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const linhas: string[][] = []
  let linha: string[] = []
  let campo = ''
  let aspas = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++ }
      else if (c === '"') aspas = false
      else campo += c
    } else if (c === '"') aspas = true
    else if (c === sep) { linha.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      linha.push(campo); campo = ''
      if (linha.some(x => x.trim() !== '')) linhas.push(linha)
      linha = []
    } else campo += c
  }
  linha.push(campo)
  if (linha.some(x => x.trim() !== '')) linhas.push(linha)
  return linhas
}

/** Evita que o Excel/Sheets execute como fórmula um texto que começa com = + - @. */
export function neutralizarFormula(v: string): string {
  return /^[=+\-@\t\r]/.test(v) && !/^-?\d+([.,]\d+)?$/.test(v) ? `'${v}` : v
}

export function paraCSV(linhas: (string | number | null | undefined)[][]): string {
  const cel = (v: string | number | null | undefined) => {
    const s = neutralizarFormula(v == null ? '' : String(v))
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '\uFEFF' + linhas.map(l => l.map(cel).join(';')).join('\r\n') + '\r\n'
}

export function baixarArquivo(nome: string, conteudo: string, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ---------------------------------------------------------------- importação da planilha
export type CampoImport = 'codigo' | 'nome' | 'categoria' | 'marca' | 'modelo' | 'numero_serie' | 'valor' | 'local' | 'conservacao' | 'quantidade' | 'observacoes' | 'link' | 'legado' | 'principal'

const SINONIMOS: Record<CampoImport, string[]> = {
  codigo: ['codigo', 'cod', 'etiqueta', 'patrimonio', 'tombamento', 'numero patrimonial', 'n patrimonial', 'numero do patrimonio', 'numero patrimonio'],
  legado: ['id'],
  principal: ['id do item principal', 'item principal', 'principal'],
  link: ['link', 'url'],
  nome: ['nome', 'equipamento', 'item', 'descricao', 'produto'],
  categoria: ['categoria', 'tipo', 'grupo'],
  marca: ['marca', 'fabricante'],
  modelo: ['modelo'],
  numero_serie: ['serie', 'numero de serie', 'n serie', 'n de serie', 'ns', 'num serie'],
  valor: ['valor', 'preco', 'custo', 'valor unitario'],
  local: ['local', 'localizacao', 'sala', 'setor'],
  conservacao: ['estado', 'conservacao', 'estado de conservacao', 'condicao'],
  quantidade: ['quantidade', 'qtd', 'qtde', 'qte'],
  observacoes: ['observacoes', 'observacao', 'obs', 'notas'],
}

export function mapearColunas(cabecalho: string[]): Partial<Record<CampoImport, number>> {
  const mapa: Partial<Record<CampoImport, number>> = {}
  const norm = cabecalho.map(h => semAcento(h).replace(/r\$/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim())
  for (const campo of Object.keys(SINONIMOS) as CampoImport[]) {
    const i = norm.findIndex((h, idx) => SINONIMOS[campo].includes(h) && !Object.values(mapa).includes(idx))
    if (i >= 0) mapa[campo] = i
  }
  return mapa
}

const ESTADOS: [RegExp, Conservacao][] = [
  [/^novo/, 'novo'], [/^(bom|boa|otimo|excelente)/, 'bom'], [/^(regular|razoavel|medio)/, 'regular'],
  [/^(ruim|danific|quebrad|defeito|pessimo|mau)/, 'danificado'],
]

export interface ItemImportado {
  linha: number
  tipo: 'patrimonio' | 'consumivel'
  codigo: string | null
  nome: string
  categoria: string | null
  marca: string | null
  modelo: string | null
  numero_serie: string | null
  valor_centavos: number | null
  local: string | null
  conservacao: Conservacao
  quantidade: number
  observacoes: string | null
  link: string | null
  legadoId: string | null
  principal: string | null   // ID legado do item principal (kit)
}

export function converterLinha(
  row: string[], mapa: Partial<Record<CampoImport, number>>, sigla: string, numeroLinha: number,
): { item?: ItemImportado; erro?: string } {
  const g = (c: CampoImport) => (mapa[c] === undefined ? '' : (row[mapa[c]!] ?? '').trim())
  const nome = g('nome')
  if (!nome) return { erro: 'Sem nome' }
  if (nome.length > 160) return { erro: 'Nome com mais de 160 caracteres' }
  let codigo: string | null = null
  if (g('codigo')) {
    codigo = lerEtiqueta(g('codigo'), { appUrl: 'https://importacao.invalid/', siglaPadrao: sigla })
    if (!codigo) return { erro: `Código inválido: ${g('codigo').slice(0, 20)}` }
    if (codigo.split('-')[0] !== sigla) return { erro: `Código ${codigo} não é da sigla ${sigla}` }
  }
  const valor = lerValor(g('valor'))
  if (Number.isNaN(valor)) return { erro: `Valor inválido: ${g('valor').slice(0, 20)}` }
  let quantidade = 1
  if (g('quantidade')) {
    quantidade = Number(g('quantidade').replace(',', '.'))
    if (!Number.isInteger(quantidade) || quantidade < 0 || quantidade > 1_000_000) return { erro: `Quantidade inválida: ${g('quantidade').slice(0, 20)}` }
  }
  const estadoTxt = semAcento(g('conservacao'))
  const conservacao = ESTADOS.find(([r]) => r.test(estadoTxt))?.[1] ?? 'nao_informado'
  const consumivel = !codigo && quantidade > 1
  const corta = (c: CampoImport, n: number) => g(c).slice(0, n) || null
  return {
    item: {
      linha: numeroLinha, tipo: consumivel ? 'consumivel' : 'patrimonio', codigo, nome, categoria: corta('categoria', 60), marca: corta('marca', 80),
      modelo: corta('modelo', 80), numero_serie: consumivel ? null : corta('numero_serie', 80), valor_centavos: valor, local: corta('local', 80),
      conservacao, quantidade: consumivel ? quantidade : 1, observacoes: corta('observacoes', 2000),
      link: /^https?:\/\/\S+$/i.test(g('link')) && g('link').length <= 2000 ? g('link') : null,
      legadoId: corta('legado', 80), principal: corta('principal', 80),
    },
  }
}
