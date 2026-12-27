/** Anel de proporções: uma fatia por grupo, com o total no meio. */
export function Anel({ fatias, numero, legenda }: { fatias: { cor: string; peso: number }[]; numero: string; legenda: string }) {
  const total = fatias.reduce((s, f) => s + f.peso, 0)
  const volta = 2 * Math.PI * 70
  const folga = fatias.length > 1 ? 18 : 0
  const partes = fatias.map(f => (total > 0 ? (f.peso / total) * volta : 0))
  return (
    <div className="anel">
      <svg viewBox="0 0 176 176" aria-hidden="true">
        {total > 0 && fatias.map((f, i) => {
          const inicio = partes.slice(0, i).reduce((s, p) => s + p, 0)
          return <circle key={i} cx="88" cy="88" r="70" fill="none" stroke={f.cor} strokeWidth="14" strokeLinecap="round"
            strokeDasharray={`${Math.max(0.1, partes[i] - folga)} ${volta}`} strokeDashoffset={-(inicio + folga / 2)} transform="rotate(-90 88 88)" />
        })}
      </svg>
      <div><b>{numero}</b><span>{legenda}</span></div>
    </div>
  )
}
