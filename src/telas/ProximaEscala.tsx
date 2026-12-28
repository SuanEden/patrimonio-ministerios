import { useEffect, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarEventos } from '../lib/dados'
import { diaHora, meus, proximos, type Evento } from '../lib/escalas'

/** No Início: o próximo evento em que a pessoa está escalada. Sem escala, não aparece. */
export function ProximaEscala({ ctx, abrir }: { ctx: Contexto; abrir: () => void }) {
  const [evento, setEvento] = useState<Evento | null>(null)
  const eu = ctx.vinculo.membroId, m = ctx.vinculo.ministerio.id
  useEffect(() => {
    let vivo = true
    carregarEventos(m).then(l => { if (vivo) setEvento(meus(proximos(l), eu)[0] ?? null) }).catch(() => undefined)
    return () => { vivo = false }
  }, [m, eu])
  if (!evento) return null
  return (
    <button className="proxima-escala" onClick={abrir}>
      <small>Sua próxima escala</small><b>{evento.nome}</b>
      <span>{diaHora(evento.inicio)} · {evento.escalas.filter(s => s.membro_id === eu).map(s => s.funcao).join(', ')}</span>
    </button>
  )
}
