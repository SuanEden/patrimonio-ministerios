import { useState } from 'react'
import type { Equipamento } from '../lib/tipos'

/** Escolhe, entre os itens já cadastrados, os que ficam junto deste (ex.: cabo e controle do projetor). */
export function Vincular({ opcoes, marcados, mudar }: { opcoes: Equipamento[]; marcados: Set<string>; mudar: (s: Set<string>) => void }) {
  const [busca, setBusca] = useState('')
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const vistos = opcoes.filter(e => !termo || `${e.nome} ${e.codigo ?? ''} ${e.categoria ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo))
  const alternar = (id: string) => { const n = new Set(marcados); if (n.has(id)) n.delete(id); else n.add(id); mudar(n) }

  if (!opcoes.length) return <p className="muted">Ainda não há outros itens soltos para vincular.</p>
  return (
    <div className="vincular">
      {opcoes.length > 6 && <input type="search" aria-label="Buscar item para vincular" placeholder="Buscar por nome ou etiqueta" value={busca} onChange={e => setBusca(e.target.value)} />}
      <ul>{vistos.map(e => (
        <li key={e.id}><label className={marcados.has(e.id) ? 'marcada' : undefined}>
          <input type="checkbox" checked={marcados.has(e.id)} onChange={() => alternar(e.id)} />
          <span><strong>{e.nome}</strong><small>{[e.codigo ?? 'Sem etiqueta', e.local].filter(Boolean).join(' · ')}</small></span>
        </label></li>
      ))}</ul>
      {vistos.length === 0 && <p className="muted">Nada encontrado.</p>}
      {marcados.size > 0 && <p className="ok" role="status">{marcados.size === 1 ? '1 item vinculado' : `${marcados.size} itens vinculados`} a este.</p>}
    </div>
  )
}
