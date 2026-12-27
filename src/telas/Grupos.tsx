import { useState } from 'react'
import { corDe } from '../lib/cores'
import type { Vista } from '../lib/contexto'
import { moeda } from '../lib/formato'
import type { Equipamento } from '../lib/tipos'
import { Marca } from './Marca'

/** Atalhos grandes por categoria ou local: toque e veja os itens. */
export function Grupos({ itens, abrir, completar }: { itens: Equipamento[]; abrir: (v: Vista) => void; completar?: () => void }) {
  const [por, setPor] = useState<'categoria' | 'local'>('categoria')
  const grupos = new Map<string, { n: number; valor: number }>()
  for (const e of itens) {
    const nome = e[por] || ''
    const g = grupos.get(nome) ?? { n: 0, valor: 0 }
    grupos.set(nome, { n: g.n + 1, valor: g.valor + (e.valor_centavos ?? 0) * (e.tipo === 'consumivel' ? e.quantidade : 1) })
  }
  // Os sem informação ficam por último: são um lembrete, não um grupo.
  const lista = [...grupos].sort((a, b) => Number(!a[0]) - Number(!b[0]) || b[1].n - a[1].n)
  const semNada = por === 'categoria' ? 'Sem categoria' : 'Sem local'

  return (
    <section className="grupos-caixa" aria-label="Ver itens por grupo">
      <div className="segmentos" role="group" aria-label="Agrupar por">
        <Marca />
        <button aria-pressed={por === 'categoria'} onClick={() => setPor('categoria')}>Categorias</button>
        <button aria-pressed={por === 'local'} onClick={() => setPor('local')}>Locais</button>
      </div>
      <ul className="blocos-grupo" key={por}>{lista.map(([nome, g], i) => (
        <li key={nome} style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}>
          <button className={nome ? 'bloco' : 'bloco vazio'} style={{ ['--cat' as string]: corDe(nome || null) }}
            onClick={() => (!nome && completar ? completar() : abrir({ t: 'lista', [por]: nome || '-' }))}>
            <i aria-hidden="true">{nome ? nome.charAt(0).toUpperCase() : '?'}</i>
            <strong>{nome || semNada}</strong>
            <span>{g.n} {g.n === 1 ? 'item' : 'itens'}{g.valor > 0 && <> · <span className="valor">{moeda(g.valor)}</span></>}</span>
            {!nome && completar && <em>Completar agora</em>}
          </button>
        </li>
      ))}</ul>
    </section>
  )
}
