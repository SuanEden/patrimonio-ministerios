import type { Contexto, Vista } from '../lib/contexto'
import { dataBR, emAtraso } from '../lib/formato'
import { Icone } from '../lib/icones'

/** Blocos extras do Início, só no computador. */
export function Painel({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const todos = ctx.equipamentos
  return (
    <div className="painel-extra">
      <section className="card">
        <h2 className="secao-titulo">Com quem está</h2>
        {ctx.emprestimos.length === 0 && <p className="muted">Nada retirado no momento.</p>}
        <ul className="lista">{ctx.emprestimos.slice(0, 6).map(x => (
          <li key={x.equipamento_id}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: x.equipamento_id })}>
            <span className="icone-caixa"><Icone nome="emprestimos" /></span>
            <span className="linha-corpo"><strong>{todos.find(e => e.id === x.equipamento_id)?.nome ?? 'Equipamento'}</strong>
              <span className="muted">{ctx.membros.find(m => m.id === x.membro_id)?.nome ?? 'alguém'}{x.devolucao_prevista ? ` · até ${dataBR(x.devolucao_prevista.slice(0, 10))}` : ''}</span></span>
            {emAtraso(x.devolucao_prevista) && <span className="selo selo-perigo">Atrasado</span>}
          </button></li>
        ))}</ul>
      </section>
    </div>
  )
}
