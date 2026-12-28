import { useState } from 'react'

export interface Fatia { cor: string; peso: number; nome?: string; texto?: string }

/**
 * Anel de proporções, com o total no meio. Com `aoEscolher`, tocar numa fatia a destaca
 * e o meio passa a dizer o que ela é.
 */
export function Anel({ fatias, numero, legenda, ativa = null, aoEscolher }: { fatias: Fatia[]; numero: string; legenda: string; ativa?: number | null; aoEscolher?: (i: number | null) => void }) {
  const total = fatias.reduce((s, f) => s + f.peso, 0)
  const volta = 2 * Math.PI * 70
  const folga = fatias.length > 1 ? 18 : 0
  const partes = fatias.map(f => (total > 0 ? (f.peso / total) * volta : 0))
  const escolhida = ativa == null ? undefined : fatias[ativa]
  return (
    <div className={aoEscolher ? 'anel tocavel' : 'anel'}>
      <svg viewBox="0 0 176 176" aria-hidden="true">
        {total > 0 && fatias.map((f, i) => {
          const inicio = partes.slice(0, i).reduce((s, p) => s + p, 0)
          return <circle key={i} cx="88" cy="88" r="70" fill="none" stroke={f.cor} strokeWidth={ativa === i ? 22 : 14} strokeLinecap="round" opacity={escolhida && ativa !== i ? .25 : 1}
            strokeDasharray={`${Math.max(0.1, partes[i] - folga)} ${volta}`} strokeDashoffset={-(inicio + folga / 2)} transform="rotate(-90 88 88)"
            onClick={aoEscolher ? () => aoEscolher(ativa === i ? null : i) : undefined} />
        })}
      </svg>
      {escolhida
        ? <div className="anel-escolhida" role="status"><b style={{ color: escolhida.cor }}>{escolhida.texto ?? `${Math.round((escolhida.peso / total) * 100)}%`}</b><span>{escolhida.nome}</span></div>
        : <div><b>{numero}</b><span>{legenda}</span></div>}
    </div>
  )
}

/** Anel com a lista do que é cada cor. Lista e anel destacam um ao outro. */
export function Grafico({ fatias, numero, legenda }: { fatias: Fatia[]; numero: string; legenda: string }) {
  const [ativa, setAtiva] = useState<number | null>(null)
  const total = fatias.reduce((s, f) => s + f.peso, 0)
  return (
    <div className="grafico-anel">
      <Anel fatias={fatias} numero={numero} legenda={legenda} ativa={ativa} aoEscolher={setAtiva} />
      <ul className="legenda-anel">{fatias.map((f, i) => (
        <li key={f.nome ?? i}><button type="button" aria-pressed={ativa === i} onClick={() => setAtiva(ativa === i ? null : i)}>
          <i style={{ background: f.cor }} aria-hidden="true" /><span>{f.nome}</span>
          <b>{f.texto}</b><small>{total > 0 ? Math.round((f.peso / total) * 100) : 0}%</small>
        </button></li>
      ))}</ul>
    </div>
  )
}
