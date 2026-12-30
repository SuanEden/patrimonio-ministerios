import { useEffect, useState } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { carregarEventos } from '../lib/dados'
import { diaHora, meus, proximos, type Evento } from '../lib/escalas'

/** Liga o membro à agenda e ao estoque: próximas escalas e itens que estão com ele. */
export function VidaDoMembro({ ctx, membroId, abrir }: { ctx: Contexto; membroId: string; abrir: (v: Vista) => void }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  useEffect(() => {
    let vivo = true
    void Promise.resolve().then(() => carregarEventos(ctx.vinculo.ministerio.id)).then(e => { if (vivo) setEventos(e) }).catch(() => undefined)
    return () => { vivo = false }
  }, [ctx.vinculo.ministerio.id])

  const escalas = eventos ? proximos(meus(eventos, membroId)).slice(0, 3) : null
  const comEle = ctx.emprestimos.filter(x => x.membro_id === membroId).flatMap(x => ctx.equipamentos.filter(e => e.id === x.equipamento_id))
  return (
    <div className="vida-membro">
      {escalas && <section>
        <h3 className="secao-titulo">Próximas escalas</h3>
        {escalas.length ? <ul>{escalas.map(e => <li key={e.id}><strong>{e.nome}</strong>
          <span className="muted">{diaHora(e.inicio)} · {e.escalas.filter(s => s.membro_id === membroId).map(s => s.funcao).join(', ')}</span></li>)}</ul>
          : <p className="muted">Nenhuma escala marcada.</p>}
      </section>}
      <section>
        <h3 className="secao-titulo">Itens que estão com o membro</h3>
        {comEle.length ? <ul>{comEle.map(e => <li key={e.id}><button type="button" onClick={() => abrir({ t: 'detalhe', id: e.id })}>
          <strong>{e.nome}</strong><span className="muted">{e.codigo ?? 'Sem etiqueta'}</span></button></li>)}</ul>
          : <p className="muted">Nenhum item agora.</p>}
      </section>
    </div>
  )
}
