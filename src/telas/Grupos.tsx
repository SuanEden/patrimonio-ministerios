import { useState } from 'react'
import { corDe } from '../lib/cores'
import type { Vista } from '../lib/contexto'
import { moeda } from '../lib/formato'
import { agrupar, iconeDe } from '../lib/aparencia'
import { valorEmEstoque } from '../lib/totais'
import { Icone } from '../lib/icones'
import type { Equipamento } from '../lib/tipos'
import { Anel } from './Anel'
import { Marca } from './Marca'

/** Onde está o patrimônio: anel e lista por categoria ou local. Toque e veja os itens. */
export function Grupos({ itens, abrir, completar }: { itens: Equipamento[]; abrir: (v: Vista) => void; completar?: () => void }) {
  const [por, setPor] = useState<'categoria' | 'local'>('categoria')
  const lista = agrupar(itens, por)
  const total = valorEmEstoque(itens)
  const semNada = por === 'categoria' ? 'Sem categoria' : 'Sem local'

  return (
    <section className="grupos-caixa" aria-label="Ver itens por grupo">
      <Anel fatias={lista.map(g => ({ cor: corDe(g.nome || null), peso: total > 0 ? g.valor : g.itens.length }))}
        numero={String(itens.length)} legenda={itens.length === 1 ? 'item' : 'itens'} />
      <div className="segmentos" role="group" aria-label="Agrupar por">
        <Marca />
        <button aria-pressed={por === 'categoria'} onClick={() => setPor('categoria')}>Categorias</button>
        <button aria-pressed={por === 'local'} onClick={() => setPor('local')}>Locais</button>
      </div>
      <ul className="blocos-grupo" key={por}>{lista.map((g, i) => {
        const fatia = total > 0 ? Math.round((g.valor / total) * 100) : 0
        return (
          <li key={g.nome} style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}>
            <button className={g.nome ? 'bloco' : 'bloco vazio'} style={{ ['--cat' as string]: corDe(g.nome || null) }}
              onClick={() => (!g.nome && completar ? completar() : abrir({ t: 'lista', [por]: g.nome || '-' }))}>
              <i aria-hidden="true"><Icone nome={por === 'local' ? 'local' : iconeDe(g.nome || null)} tamanho={20} /></i>
              <span><strong>{g.nome || semNada}</strong>
                <small>{g.itens.length} {g.itens.length === 1 ? 'item' : 'itens'}{fatia > 0 && ` · ${fatia}% do valor`}{!g.nome && completar && <em> · completar</em>}</small></span>
              {g.valor > 0 && <b className="valor">{moeda(g.valor)}</b>}
            </button>
          </li>
        )
      })}</ul>
    </section>
  )
}
