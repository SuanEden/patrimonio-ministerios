import { useEffect, useRef, useState } from 'react'
import { cultosFixos } from '../lib/agenda'
import { buscarTudo, type Achado } from '../lib/busca'
import { carregarEventos } from '../lib/dados'
import type { Evento } from '../lib/escalas'
import type { Equipamento, Membro } from '../lib/tipos'

const ROTULO = { item: 'Item', pessoa: 'Pessoa', evento: 'Evento' }

export function BuscaGlobal({ itens, membros, ministerioId, aoEscolher }: { itens: Equipamento[]; membros: Membro[]; ministerioId: string; aoEscolher: (a: Achado) => void }) {
  const [q, setQ] = useState('')
  const [eventos, setEventos] = useState<{ de: string; lista: Evento[] }>({ de: '', lista: [] })
  const campo = useRef<HTMLInputElement>(null)
  // "/" leva à busca, como atalho no computador.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement).closest('input, textarea, dialog')) return
      e.preventDefault()
      campo.current?.focus()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])
  // Os eventos só são buscados quando alguém usa a busca.
  const buscarEventos = () => {
    if (eventos.de === ministerioId) return
    carregarEventos(ministerioId).then(lista => setEventos({ de: ministerioId, lista: Array.isArray(lista) ? lista : [] })).catch(() => undefined)
  }
  const achados = buscarTudo(q, itens, membros, eventos.de === ministerioId ? eventos.lista : [], cultosFixos())
  const escolher = (a: Achado) => { aoEscolher(a); setQ('') }
  return (
    <div className="busca-global">
      <input ref={campo} type="search" aria-label="Buscar item, pessoa ou evento" placeholder="Buscar item, pessoa ou evento…" value={q} onFocus={buscarEventos} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQ(''); if (e.key === 'Enter' && achados[0]) escolher(achados[0]) }} />
      {q.trim() && (
        <ul className="resultados card" aria-label="Resultados da busca">
          {achados.length === 0 && <li className="muted">Nada encontrado.</li>}
          {achados.map(a => (
            <li key={`${a.tipo}-${a.id || a.titulo + a.sub}`}><button onClick={() => escolher(a)}>
              <strong>{a.titulo}</strong><span className="muted"> · {ROTULO[a.tipo]}{a.sub && ` · ${a.sub}`}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  )
}
