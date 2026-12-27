import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { diasDoMes, isoDe } from '../lib/calendario'
import { dataBR } from '../lib/formato'
import { Icone } from '../lib/icones'

interface Props { value: string; onChange: (e: { target: { value: string } }) => void; required?: boolean; disabled?: boolean; hora?: boolean }

/** Campo de data (e hora) com calendário próprio. O valor segue o formato do input do navegador. */
export function CampoData({ value, onChange, required, disabled, hora }: Props) {
  const [aberto, setAberto] = useState(false)
  const [mes, setMes] = useState({ a: 2000, m: 0 })
  const botao = useRef<HTMLButtonElement>(null)
  const [dia = '', relogio = ''] = value.split('T')
  const agora = new Date()
  const hoje = isoDe(agora.getFullYear(), agora.getMonth(), agora.getDate())

  const abrir = () => {
    const [a, m] = (dia || hoje).split('-').map(Number)
    setMes({ a, m: m - 1 })
    setAberto(true)
  }
  const fechar = () => { setAberto(false); botao.current?.focus() }
  const emitir = (d: string, h: string) => onChange({ target: { value: !d ? '' : hora ? `${d}T${h || '19:00'}` : d } })
  const andar = (n: number) => setMes(({ a, m }) => { const x = new Date(Date.UTC(a, m + n, 1)); return { a: x.getUTCFullYear(), m: x.getUTCMonth() } })
  const titulo = new Date(Date.UTC(mes.a, mes.m, 1)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

  return (
    <span className="campo-data">
      <button ref={botao} type="button" className="seletor" disabled={disabled} aria-haspopup="dialog" onClick={abrir}>
        <span>{dia ? `${dataBR(dia)}${hora ? ` às ${relogio}` : ''}` : 'Escolher data'}</span><Icone nome="agenda" tamanho={18} />
      </button>
      {required && <input className="so-validacao" tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} />}
      {aberto && createPortal(
        <dialog className="folha-opcoes calendario" aria-label="Escolher data" onClose={fechar}
          ref={d => { if (d && !d.open) d.showModal() }} onClick={e => { if (e.target === e.currentTarget) fechar() }}>
          <div className="cal-corpo">
            <div className="cal-topo">
              <button type="button" aria-label="Ano anterior" onClick={() => andar(-12)}>«</button>
              <button type="button" aria-label="Mês anterior" onClick={() => andar(-1)}>‹</button>
              <strong aria-live="polite">{titulo}</strong>
              <button type="button" aria-label="Próximo mês" onClick={() => andar(1)}>›</button>
              <button type="button" aria-label="Próximo ano" onClick={() => andar(12)}>»</button>
            </div>
            <div className="cal-grade">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((s, i) => <span key={i} aria-hidden="true">{s}</span>)}
              {diasDoMes(mes.a, mes.m).map((d, i) => d === null ? <span key={`v${i}`} /> : (
                <button type="button" key={d} aria-label={dataBR(d)} aria-pressed={d === dia} data-hoje={d === hoje || undefined}
                  onClick={() => { emitir(d, relogio); if (!hora) fechar() }}>{Number(d.slice(8))}</button>
              ))}
            </div>
            {hora && <label className="cal-hora">Horário<input type="time" value={relogio || '19:00'} onChange={e => emitir(dia || hoje, e.target.value)} /></label>}
            <div className="cal-rodape">
              <button type="button" className="btn btn-sec" onClick={() => { emitir('', ''); fechar() }}>Limpar</button>
              <button type="button" className="btn" onClick={() => { if (!hora) emitir(hoje, ''); fechar() }}>{hora ? 'Pronto' : 'Hoje'}</button>
            </div>
          </div>
        </dialog>, document.body)}
    </span>
  )
}
