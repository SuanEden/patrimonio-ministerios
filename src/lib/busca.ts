import type { Fixo } from './agenda'
import type { Evento } from './escalas'
import { diaHora } from './escalas'
import { combinaBusca } from './formato'
import type { Equipamento, Membro } from './tipos'

export interface Achado { tipo: 'item' | 'pessoa' | 'evento'; id: string; titulo: string; sub: string }

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Uma busca só para itens, pessoas e eventos (marcados ou cultos fixos). */
export function buscarTudo(q: string, itens: Equipamento[], membros: Membro[], eventos: Evento[], fixos: Fixo[] = []): Achado[] {
  const t = simples(q.trim())
  if (!t) return []
  const pessoas: Achado[] = membros.filter(m => m.ativo && simples(`${m.nome} ${m.funcao ?? ''}`).includes(t))
    .map(m => ({ tipo: 'pessoa', id: m.id, titulo: m.nome, sub: m.funcao ?? '' }))
  const marcados: Achado[] = eventos.filter(e => simples(e.nome).includes(t))
    .map(e => ({ tipo: 'evento', id: e.id, titulo: e.nome, sub: diaHora(e.inicio) }))
  const cultos: Achado[] = fixos.filter(c => simples(c.nome).includes(t) && !eventos.some(e => new Date(e.inicio).getTime() === c.inicio.getTime()))
    .map(c => ({ tipo: 'evento', id: '', titulo: c.nome, sub: diaHora(c.inicio.toISOString()) }))
  const coisas: Achado[] = itens.filter(e => combinaBusca(e, q))
    .map(e => ({ tipo: 'item', id: e.id, titulo: e.nome, sub: [e.codigo ?? 'consumível', e.local].filter(Boolean).join(' · ') }))
  return [...pessoas.slice(0, 4), ...[...marcados, ...cultos].slice(0, 4), ...coisas.slice(0, 8)]
}
