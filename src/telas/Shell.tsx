import { useState } from 'react'
import type { Vinculo } from '../lib/tipos'
import { supabase } from '../lib/supabase'

type Rota = 'inicio' | 'estoque' | 'escanear' | 'orcamentos' | 'mais'

const ROTAS: { id: Rota; rotulo: string; icone: string }[] = [
  { id: 'inicio', rotulo: 'Início', icone: '⌂' },
  { id: 'estoque', rotulo: 'Estoque', icone: '▦' },
  { id: 'escanear', rotulo: 'Escanear', icone: '⌗' },
  { id: 'orcamentos', rotulo: 'Orçamentos', icone: '🧾' },
  { id: 'mais', rotulo: 'Mais', icone: '☰' },
]

export function Shell({ vinculos }: { vinculos: Vinculo[] }) {
  const [rota, setRota] = useState<Rota>('inicio')
  const [atual, setAtual] = useState(vinculos[0])
  const titulo = ROTAS.find(r => r.id === rota)!.rotulo

  return (
    <div className="shell">
      <nav className="lateral" aria-label="Navegação principal">
        <strong style={{ color: '#fff', fontFamily: 'Manrope', fontSize: 17, marginBottom: 14 }}>Patrimônio</strong>
        {vinculos.length > 1 ? (
          <select aria-label="Ministério" value={atual.ministerio.id} onChange={e => setAtual(vinculos.find(v => v.ministerio.id === e.target.value)!)}>
            {vinculos.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
          </select>
        ) : <span className="muted">{atual.ministerio.nome}</span>}
        {ROTAS.map(r => (
          <button key={r.id} aria-current={rota === r.id ? 'page' : undefined} onClick={() => setRota(r.id)}>
            <span aria-hidden="true">{r.icone}</span>{r.rotulo}
          </button>
        ))}
      </nav>
      <main className="conteudo">
        <p className="muted">{atual.ministerio.nome} · {atual.papel}</p>
        <h1>{titulo}</h1>
        <div className="card" style={{ marginTop: 16 }}>
          <p>Esta área será construída nas próximas etapas do plano.</p>
          {rota === 'mais' && <button className="btn btn-sec" onClick={() => supabase?.auth.signOut()}>Sair</button>}
        </div>
      </main>
      <nav className="barra" aria-label="Navegação principal">
        {ROTAS.map(r => (
          <button key={r.id} className={r.id === 'escanear' ? 'fab' : undefined} aria-label={r.rotulo}
            aria-current={rota === r.id ? 'page' : undefined} onClick={() => setRota(r.id)}>
            <span className="icone" aria-hidden="true">{r.icone}</span>{r.id !== 'escanear' && r.rotulo}
          </button>
        ))}
      </nav>
    </div>
  )
}
