import { useState } from 'react'
import { corDe } from '../lib/cores'
import { moeda } from '../lib/formato'
import { useContador } from '../lib/movimento'
import type { Equipamento } from '../lib/tipos'
import { Marca } from './Marca'

/** Anel que se desenha, com a lista colorida embaixo (a tela inicial do NEXO Bank). */
export function Anel({ itens }: { itens: Equipamento[] }) {
  const [por, setPor] = useState<'categoria' | 'local'>('categoria')
  const grupos = new Map<string, { itens: number; valor: number }>()
  for (const e of itens) {
    const nome = e[por] || 'Não informado'
    const g = grupos.get(nome) ?? { itens: 0, valor: 0 }
    grupos.set(nome, { itens: g.itens + 1, valor: g.valor + (e.valor_centavos ?? 0) * (e.tipo === 'consumivel' ? e.quantidade : 1) })
  }
  const lista = [...grupos].sort((a, b) => b[1].itens - a[1].itens)
  const total = useContador(itens.length)
  const cor = (n: string) => corDe(n === 'Não informado' ? null : n)
  let inicio = 0

  return (
    <section className="card anel-caixa" aria-label="Itens por grupo">
      <div className="anel">
        <svg viewBox="0 0 120 120" aria-hidden="true" key={por}>
          {lista.map(([nome, g], i) => {
            const fatia = (g.itens / itens.length) * 100
            const vao = lista.length > 1 ? Math.min(3, fatia / 2) : 0
            const de = inicio
            inicio += fatia
            return <circle key={nome} cx="60" cy="60" r="50" pathLength={100} style={{ stroke: cor(nome), animationDelay: `${i * 90}ms`, ['--fatia' as string]: fatia - vao }} strokeDashoffset={-de} />
          })}
        </svg>
        <div><strong>{total}</strong><span className="muted">{itens.length === 1 ? 'item' : 'itens'}</span></div>
      </div>
      <div className="segmentos" role="group" aria-label="Agrupar por">
        <Marca />
        <button aria-pressed={por === 'categoria'} onClick={() => setPor('categoria')}>Categorias</button>
        <button aria-pressed={por === 'local'} onClick={() => setPor('local')}>Locais</button>
      </div>
      <ul className="grupos" key={por}>{lista.slice(0, 6).map(([nome, g]) => (
        <li key={nome}>
          <i style={{ background: cor(nome) }} aria-hidden="true">{nome.charAt(0).toUpperCase()}</i>
          <span><strong>{nome}</strong><span className="muted">{Math.round((g.itens / itens.length) * 100)}% · {g.itens} {g.itens === 1 ? 'item' : 'itens'}</span></span>
          <b className="valor">{moeda(g.valor)}</b>
        </li>
      ))}</ul>
    </section>
  )
}
