import { useEffect, useRef, useState } from 'react'
import { combinaBusca } from '../lib/formato'
import type { Equipamento } from '../lib/tipos'

export function BuscaGlobal({ itens, aoEscolher }: { itens: Equipamento[]; aoEscolher: (id: string) => void }) {
  const [q, setQ] = useState('')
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
  const achados = q.trim() ? itens.filter(e => combinaBusca(e, q)).slice(0, 8) : []
  return (
    <div className="busca-global">
      <input ref={campo} type="search" aria-label="Buscar equipamento" placeholder="Buscar equipamento…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQ(''); if (e.key === 'Enter' && achados[0]) { aoEscolher(achados[0].id); setQ('') } }} />
      {q.trim() && (
        <ul className="resultados card" aria-label="Resultados da busca">
          {achados.length === 0 && <li className="muted">Nada encontrado.</li>}
          {achados.map(e => (
            <li key={e.id}><button onClick={() => { aoEscolher(e.id); setQ('') }}>
              <strong>{e.nome}</strong><span className="muted"> · {e.codigo ?? 'consumível'}{e.local ? ` · ${e.local}` : ''}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  )
}
