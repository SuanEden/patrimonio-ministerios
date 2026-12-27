import { lerValor } from './formato'
import type { Equipamento } from './tipos'

export type Falta = 'valor' | 'local' | 'categoria' | 'foto'
export const CATEGORIAS = ['Áudio', 'Vídeo', 'Iluminação', 'Cabos', 'Computadores', 'Acessórios']

/** Palpite pelo nome; a pessoa confere antes de salvar. A ordem importa: "cabo de microfone" é cabo. */
const PALPITES: [RegExp, string][] = [
  [/\b(cabo|extensao|adaptador|conector|plug)/, 'Cabos'],
  [/\b(tripe|suporte|bateria|carregador|pilha|cartao|bolsa|case|pedestal|mesa de apoio|fita)/, 'Acessórios'],
  [/\b(camera|lente|filmadora|projetor|telao|tela|tv|televisao|monitor|switcher|atem|capture|placa de captura|gimbal|transmissor de video)/, 'Vídeo'],
  [/\b(microfone|mic|mesa de som|caixa de som|fone|headset|amplificador|interface de audio|retorno|receptor|direct box|audio)/, 'Áudio'],
  [/\b(luz|refletor|led|iluminador|holofote|softbox|dmx|ring light)/, 'Iluminação'],
  [/\b(notebook|computador|pc|teclado|mouse|hd|ssd|roteador|nobreak|impressora|tablet)/, 'Computadores'],
]
export function sugerirCategoria(nome: string): string | null {
  const t = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return PALPITES.find(([re]) => re.test(t))?.[1] ?? null
}
export const falta = (e: Equipamento, f: Falta) => (f === 'valor' ? e.valor_centavos == null : f === 'local' ? !e.local : f === 'categoria' ? !e.categoria : !e.foto_path)
export const incompletos = (itens: Equipamento[]) => itens.filter(e => e.situacao !== 'baixado' && (['valor', 'local', 'categoria', 'foto'] as const).some(f => falta(e, f)))

export interface Rascunho { valor?: string; local?: string; categoria?: string }

/** Só o que foi preenchido; campo em branco não apaga o que já existe. */
export function mudancas(r: Rascunho): { dados: { valor_centavos?: number; local?: string; categoria?: string }; erro?: string } {
  const dados: { valor_centavos?: number; local?: string; categoria?: string } = {}
  const valor = lerValor(r.valor ?? '')
  if (Number.isNaN(valor)) return { dados: {}, erro: 'Valor inválido. Use o formato 1.234,56.' }
  if (valor != null) dados.valor_centavos = valor
  if (r.local?.trim()) dados.local = r.local.trim().slice(0, 80)
  if (r.categoria?.trim()) dados.categoria = r.categoria.trim().slice(0, 60)
  return { dados }
}
