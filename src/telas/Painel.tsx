import type { Contexto, Vista } from '../lib/contexto'
import { dataBR, emAtraso, moeda } from '../lib/formato'
import { Icone } from '../lib/icones'
import type { Equipamento } from '../lib/tipos'

const valorDe = (e: Equipamento) => (e.valor_centavos ?? 0) * (e.tipo === 'consumivel' ? e.quantidade : 1)

function agrupar(itens: Equipamento[], chave: (e: Equipamento) => string | null) {
  const m = new Map<string, { itens: number; valor: number }>()
  for (const e of itens) {
    const k = chave(e) || 'Não informado'
    const g = m.get(k) ?? { itens: 0, valor: 0 }
    m.set(k, { itens: g.itens + 1, valor: g.valor + valorDe(e) })
  }
  return [...m].sort((a, b) => b[1].itens - a[1].itens || b[1].valor - a[1].valor).slice(0, 6)
}

function Barras({ titulo, linhas }: { titulo: string; linhas: ReturnType<typeof agrupar> }) {
  const maior = Math.max(1, ...linhas.map(l => l[1].itens))
  return (
    <section className="card">
      <h2 className="secao-titulo">{titulo}</h2>
      {linhas.length === 0 && <p className="muted">Ainda sem itens.</p>}
      <ul className="barras">{linhas.map(([nome, g]) => (
        <li key={nome}>
          <span>{nome}</span><span className="muted">{g.itens} · <span className="valor">{moeda(g.valor)}</span></span>
          <i aria-hidden="true"><b style={{ width: `${(g.itens / maior) * 100}%` }} /></i>
        </li>
      ))}</ul>
    </section>
  )
}

/** Blocos extras do Início, só no computador. */
export function Painel({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const todos = ctx.equipamentos
  return (
    <div className="painel-extra">
      <Barras titulo="Por categoria" linhas={agrupar(todos, e => e.categoria)} />
      <Barras titulo="Por local" linhas={agrupar(todos, e => e.local)} />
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
