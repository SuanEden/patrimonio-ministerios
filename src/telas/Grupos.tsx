import { useState } from 'react'
import { coresDistintas } from '../lib/cores'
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
  const [ativa, setAtiva] = useState<number | null>(null)
  const cores = coresDistintas(lista.map(g => g.nome || null))
  const semNada = por === 'categoria' ? 'Sem categoria' : 'Sem local'

  return (
    <section className="grupos-caixa" aria-label="Ver itens por grupo">
      <Anel fatias={lista.map((g, i) => ({ cor: cores[i], peso: total > 0 ? g.valor : g.itens.length, nome: g.nome || semNada, texto: total > 0 ? moeda(g.valor) : `${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}` }))}
        numero={String(itens.length)} legenda={itens.length === 1 ? 'item' : 'itens'} ativa={ativa} aoEscolher={setAtiva} />
      <p className="muted dica-anel">{total > 0 ? 'O anel mostra o valor de cada grupo.' : 'O anel mostra quantos itens há em cada grupo.'} Toque numa cor ou na lista para destacar.</p>
      <div className="segmentos" role="group" aria-label="Agrupar por">
        <Marca />
        <button aria-pressed={por === 'categoria'} onClick={() => { setPor('categoria'); setAtiva(null) }}>Categorias</button>
        <button aria-pressed={por === 'local'} onClick={() => { setPor('local'); setAtiva(null) }}>Locais</button>
      </div>
      <ul className="blocos-grupo" key={por}>{lista.map((g, i) => {
        const fatia = total > 0 ? Math.round((g.valor / total) * 100) : 0
        return (
          <li key={g.nome} style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}>
            <button className={g.nome ? 'bloco' : 'bloco vazio'} style={{ ['--cat' as string]: cores[i] }} aria-pressed={ativa === i}
              onClick={() => setAtiva(ativa === i ? null : i)}>
              <i aria-hidden="true"><Icone nome={por === 'local' ? 'local' : iconeDe(g.nome || null)} tamanho={20} /></i>
              <span><strong>{g.nome || semNada}</strong>
                <small>{g.itens.length} {g.itens.length === 1 ? 'item' : 'itens'}{fatia > 0 && ` · ${fatia}% do valor`}</small></span>
              {g.valor > 0 && <b className="valor">{moeda(g.valor)}</b>}
            </button>
            {ativa === i && <button className="ver-grupo" onClick={() => (!g.nome && completar ? completar() : abrir({ t: 'lista', [por]: g.nome || '-' }))}>{!g.nome && completar ? 'Completar cadastro' : 'Ver itens'} ›</button>}
          </li>
        )
      })}</ul>
    </section>
  )
}
