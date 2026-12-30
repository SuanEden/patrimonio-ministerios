import { useState } from 'react'
import { useMiniaturas } from '../lib/miniaturas'
import { Miniatura } from './Miniatura'
import type { Equipamento } from '../lib/tipos'

/** Escolhe, entre os itens já cadastrados, os que ficam junto deste (ex.: cabo e controle do projetor). */
export function Vincular({ opcoes, marcados, mudar, vazio = 'Ainda não há outros itens soltos para vincular.', resumo = n => `${n === 1 ? '1 item vinculado' : `${n} itens vinculados`} a este.` }: {
  opcoes: Equipamento[]; marcados: Set<string>; mudar: (s: Set<string>) => void; vazio?: string; resumo?: (n: number) => string
}) {
  const [busca, setBusca] = useState('')
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const vistos = opcoes.filter(e => !termo || `${e.nome} ${e.codigo ?? ''} ${e.categoria ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo))
  const alternar = (id: string) => { const n = new Set(marcados); if (n.has(id)) n.delete(id); else n.add(id); mudar(n) }

  const fotos = useMiniaturas(opcoes.map(e => e.foto_path))
  if (!opcoes.length) return <p className="muted">{vazio}</p>

  // Muitos itens: separa por categoria, para achar mais rápido.
  const separar = opcoes.length > 6
  const grupos = new Map<string, Equipamento[]>()
  for (const e of vistos) { const g = separar ? e.categoria ?? 'Sem categoria' : ''; grupos.set(g, [...(grupos.get(g) ?? []), e]) }
  const todos = (itens: Equipamento[], marcar: boolean) => { const n = new Set(marcados); for (const e of itens) if (marcar) n.add(e.id); else n.delete(e.id); mudar(n) }

  return (
    <div className="vincular">
      {separar && <input type="search" aria-label="Buscar item para vincular" placeholder="Buscar por nome ou etiqueta" value={busca} onChange={e => setBusca(e.target.value)} />}
      <div className="vincular-rolagem">
        {[...grupos].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([nome, itens]) => {
          const cheio = itens.every(e => marcados.has(e.id))
          return (
            <section key={nome} aria-label={nome || 'Itens'}>
              {nome && <div className="vincular-grupo"><h3>{nome} · {itens.length}</h3>
                <button type="button" className="link" onClick={() => todos(itens, !cheio)}>{cheio ? 'Desmarcar' : 'Marcar todos'}</button></div>}
              <ul>{itens.map(e => (
                <li key={e.id}><label className={marcados.has(e.id) ? 'marcada' : undefined}>
                  <input type="checkbox" checked={marcados.has(e.id)} onChange={() => alternar(e.id)} />
                  <Miniatura e={e} url={fotos.get(e.foto_path ?? '')} />
                  <span><strong>{e.nome}</strong><small>{[e.codigo ?? 'Sem etiqueta', e.local].filter(Boolean).join(' · ')}</small></span>
                </label></li>
              ))}</ul>
            </section>
          )
        })}
      </div>
      {vistos.length === 0 && <p className="muted">Nada encontrado.</p>}
      {marcados.size > 0 && <p className="ok" role="status">{resumo(marcados.size)}</p>}
    </div>
  )
}
