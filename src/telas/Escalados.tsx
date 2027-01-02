import { useEffect, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarEventos } from '../lib/dados'
import { proximos, type Evento } from '../lib/escalas'
import { corDe } from '../lib/cores'

/** No pé do menu: quem está escalado no próximo evento. */
export function Escalados({ ctx }: { ctx: Contexto }) {
  const [evento, setEvento] = useState<Evento | null>(null)
  const m = ctx.vinculo.ministerio.id
  useEffect(() => {
    let vivo = true
    carregarEventos(m).then(l => { if (vivo) setEvento(proximos(l).find(e => e.escalas.length) ?? null) }).catch(() => undefined)
    return () => { vivo = false }
  }, [m])
  const nomes = [...new Set(evento?.escalas.map(s => s.membro_id))].map(id => ctx.membros.find(x => x.id === id)?.nome).filter((n): n is string => !!n)
  if (!evento || !nomes.length) return null
  return (
    <div className="escalados">
      <small>Escalados · {evento.nome}</small>
      <div>
        {nomes.slice(0, 4).map(n => <i key={n} title={n} style={{ background: corDe(n) }}>{n[0]}</i>)}
        {nomes.length > 4 && <i>+{nomes.length - 4}</i>}
      </div>
    </div>
  )
}
