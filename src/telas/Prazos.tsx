import { useState } from 'react'
import { PRAZOS } from '../lib/formato'

/** Escolha do intervalo da manutenção, em dias ('' = não tem). */
export function Prazos({ valor, escolher, travado }: { valor: string; escolher: (v: string) => void; travado?: boolean }) {
  const pronto = valor === '' || PRAZOS.some(([d]) => String(d) === valor)
  const [outro, setOutro] = useState(!pronto)
  const [digitado, setDigitado] = useState(pronto ? '' : valor)
  const marcado = (v: string) => !outro && valor === v
  const usar = (v: string) => { setOutro(false); escolher(v) }
  const dias = Number(digitado)
  const valido = Number.isInteger(dias) && dias >= 1 && dias <= 3650
  return (
    <div className="prazos">
      <div className="prazos-grade" role="group" aria-label="Repetir a manutenção a cada">
        {[['', 'Não tem'], ...PRAZOS.map(([d, r]) => [String(d), r])].map(([v, r]) =>
          <button type="button" key={r} disabled={travado} aria-pressed={marcado(v)} onClick={() => usar(v)}>{r}</button>)}
        <button type="button" disabled={travado} aria-pressed={outro} onClick={() => setOutro(true)}>Outro</button>
      </div>
      {outro && <div className="prazo-outro">
        <label>A cada quantos dias<input inputMode="numeric" placeholder="ex.: 45" value={digitado} onChange={e => setDigitado(e.target.value)} /></label>
        <button type="button" className="btn btn-sec" disabled={travado || !valido || String(dias) === valor} onClick={() => escolher(String(dias))}>Usar</button>
      </div>}
    </div>
  )
}
