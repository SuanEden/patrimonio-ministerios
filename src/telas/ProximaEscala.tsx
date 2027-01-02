import { useCallback, useEffect, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarEventos, cliente } from '../lib/dados'
import { diaHora, meus, proximos, type Evento } from '../lib/escalas'
import { avisar } from '../lib/interacao'

/** No Início: o próximo evento em que a pessoa está escalada, já com a resposta. Sem escala, não aparece. */
export function ProximaEscala({ ctx, abrir }: { ctx: Contexto; abrir: () => void }) {
  const [evento, setEvento] = useState<Evento | null>(null)
  const [erro, setErro] = useState('')
  const eu = ctx.vinculo.membroId, m = ctx.vinculo.ministerio.id
  const carregar = useCallback(() => carregarEventos(m).then(l => setEvento(meus(proximos(l), eu)[0] ?? null)).catch(() => undefined), [m, eu])
  useEffect(() => { void carregar() }, [carregar])
  if (!evento) return null
  const minha = evento.escalas.filter(s => s.membro_id === eu)
  const marcado = (r: 'vai' | 'nao') => minha.every(s => s.resposta === r)
  async function responder(vai: boolean) {
    setErro('')
    const { error } = await cliente().rpc('responder_escala', { p_evento: evento!.id, p_vai: vai })
    if (error) return setErro('Não foi possível responder. Tente de novo.')
    avisar(vai ? 'Presença confirmada' : 'Aviso enviado ao líder'); await carregar()
  }
  return (
    <section className="proxima-escala" aria-label="Sua próxima escala">
      <button type="button" className="proxima-abrir" onClick={abrir}>
        <small>Sua próxima escala</small><b>{evento.nome}</b>
        <span>{diaHora(evento.inicio)} · {minha.map(s => s.funcao).join(', ')}</span>
      </button>
      <div className="proxima-resposta">
        <button type="button" aria-pressed={marcado('vai')} onClick={() => void responder(true)}>✓ Vou</button>
        <button type="button" aria-pressed={marcado('nao')} onClick={() => void responder(false)}>Não posso</button>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </section>
  )
}
