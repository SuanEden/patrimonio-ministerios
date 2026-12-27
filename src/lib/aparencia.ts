import type { NomeIcone } from './icones'
import { valorEmEstoque } from './totais'
import type { Equipamento } from './tipos'

const ICONES: [RegExp, NomeIcone][] = [
  [/cabo/, 'cabo'], [/acessorio/, 'consumivel'], [/video|camera|projec|foto/, 'camera'], [/audio|som|instrumento|louvor/, 'microfone'],
  [/comput|informatica/, 'computador'], [/ilumin|luz/, 'luz'],
]
const limpo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Ícone redondo de cada categoria (a cor vem de corDe). */
export function iconeDe(categoria: string | null, tipo: Equipamento['tipo'] = 'patrimonio'): NomeIcone {
  const achado = categoria ? ICONES.find(([re]) => re.test(limpo(categoria))) : undefined
  return achado?.[1] ?? (tipo === 'consumivel' ? 'consumivel' : 'estoque')
}

export interface Grupo { nome: string; itens: Equipamento[]; valor: number }

/** Agrupa por local ou categoria; sem informação fica por último. */
export function agrupar(itens: Equipamento[], por: 'local' | 'categoria'): Grupo[] {
  const m = new Map<string, Equipamento[]>()
  for (const e of itens) { const k = e[por] ?? ''; const g = m.get(k); if (g) g.push(e); else m.set(k, [e]) }
  return [...m].map(([nome, lista]) => ({ nome, itens: lista, valor: valorEmEstoque(lista) }))
    .sort((a, b) => Number(!a.nome) - Number(!b.nome) || b.valor - a.valor || b.itens.length - a.itens.length)
}
