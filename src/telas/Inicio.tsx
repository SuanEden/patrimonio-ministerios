import type { Contexto, Vista } from '../lib/contexto'
import { dataBR, estadoGarantia, estoqueBaixo, moeda } from '../lib/formato'

export function Inicio({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const todos = ctx.equipamentos
  const pat = todos.filter(e => e.tipo === 'patrimonio')
  const garantias = todos.filter(e => ['vencendo', 'vencida'].includes(estadoGarantia(e.garantia_ate).tipo))
    .sort((a, b) => a.garantia_ate!.localeCompare(b.garantia_ate!))
  const baixos = todos.filter(estoqueBaixo)
  const valor = todos.reduce((s, e) => s + (e.valor_centavos ?? 0) * (e.tipo === 'consumivel' ? e.quantidade : 1), 0)
  const cards: [string, string][] = [
    ['Equipamentos', String(pat.length)], ['Em uso', String(pat.filter(e => e.situacao === 'em_uso').length)],
    ['Em manutenção', String(pat.filter(e => e.situacao === 'manutencao').length)], ['Valor do patrimônio', moeda(valor)],
  ]
  return (
    <>
      <h1>Início</h1>
      <div className="resumo">{cards.map(([r, v]) => <div className="card" key={r}><p className="muted">{r}</p><strong className="numero">{v}</strong></div>)}</div>
      <section className="card" aria-labelledby="h-gar">
        <h2 id="h-gar">Garantias para acompanhar</h2>
        {garantias.length === 0 ? <p className="muted">Nenhuma garantia vencendo nos próximos 30 dias.</p> : (
          <ul className="lista">{garantias.map(e => {
            const g = estadoGarantia(e.garantia_ate)
            return <li key={e.id}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: e.id })}>
              <span className="linha-corpo"><strong>{e.nome}</strong>
                <span className={g.tipo === 'vencida' ? 'texto-perigo' : 'muted'}>{g.tipo === 'vencida' ? `Venceu em ${dataBR(e.garantia_ate)}` : g.dias === 0 ? 'Vence hoje' : `Vence em ${g.dias} dias (${dataBR(e.garantia_ate)})`}</span></span></button></li>
          })}</ul>)}
      </section>
      <section className="card" aria-labelledby="h-baixo">
        <h2 id="h-baixo">Estoque baixo</h2>
        {baixos.length === 0 ? <p className="muted">Nenhum consumível abaixo do mínimo.</p> : (
          <ul className="lista">{baixos.map(e => <li key={e.id}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: e.id })}>
            <span className="linha-corpo"><strong>{e.nome}</strong><span className="muted">{e.quantidade} em estoque (mínimo {e.quantidade_minima})</span></span></button></li>)}</ul>)}
      </section>
      {todos.length === 0 && ctx.podeEditar && <div className="card"><p>Comece cadastrando seu primeiro equipamento.</p>
        <button className="btn" onClick={() => abrir({ t: 'form' })}>Cadastrar equipamento</button></div>}
    </>
  )
}
