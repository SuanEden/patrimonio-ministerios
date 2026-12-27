import { Children, isValidElement, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from '../lib/icones'

interface Props {
  value: string | number
  onChange: (e: { target: { value: string } }) => void
  children: ReactNode
  disabled?: boolean
  'aria-label'?: string
}

function opcoes(filhos: ReactNode): { valor: string; rotulo: string }[] {
  return Children.toArray(filhos).flatMap(f => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode }>(f)) return []
    const rotulo = Children.toArray(f.props.children).join('')
    return [{ valor: String(f.props.value ?? rotulo), rotulo }]
  })
}

/** Substitui o select do aparelho: folha que sobe no celular, janela no computador. */
export function Seletor({ value, onChange, children, disabled, 'aria-label': nome }: Props) {
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const lista = opcoes(children)
  const atual = lista.find(o => o.valor === String(value))?.rotulo ?? ''

  const fechar = () => { setAberto(false); botao.current?.focus() }

  return (
    <>
      <button ref={botao} type="button" className="seletor" disabled={disabled} aria-haspopup="dialog"
        aria-label={nome ? `${nome}: ${atual}` : undefined} onClick={() => setAberto(true)}>
        <span>{atual}</span><Icone nome="abrir" tamanho={18} />
      </button>
      {aberto && createPortal(
        <dialog className="folha-opcoes" aria-label={nome ?? 'Escolha uma opção'} onClose={fechar}
          ref={d => { if (d && !d.open) d.showModal() }} onClick={e => { if (e.target === e.currentTarget) fechar() }}>
          <ul>{lista.map(o => (
            <li key={o.valor}>
              <button type="button" aria-pressed={o.valor === String(value)} autoFocus={o.valor === String(value)}
                onClick={() => { onChange({ target: { value: o.valor } }); fechar() }}>
                {o.rotulo}{o.valor === String(value) && <Icone nome="certo" tamanho={18} />}
              </button>
            </li>
          ))}</ul>
        </dialog>, document.body)}
    </>
  )
}
