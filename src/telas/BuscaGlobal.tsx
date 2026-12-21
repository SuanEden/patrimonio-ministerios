import { useState } from 'react'
import { combinaBusca } from '../lib/formato'
import type { Equipamento } from '../lib/tipos'

export function BuscaGlobal({ itens, aoEscolher }: { itens: Equipamento[]; aoEscolher: (id: string) => void }) {
  const [q, setQ] = useState('')
  const achados = q.trim() ? itens.filter(e => combinaBusca(e, q)).slice(0, 8) : []
  return (
    <div className="busca-global">
      <input type="search" aria-label="Buscar equipamento" placeholder="Buscar equipamento…" value={q} onChange={e => setQ(e.target.value)} />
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
