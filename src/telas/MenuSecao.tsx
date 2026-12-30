import { useEffect, useState } from 'react'
import { Icone } from '../lib/icones'

export interface OpcaoMenu<T extends string> { id: T; rotulo: string; tambem?: T }

/** Botão no canto direito que abre as telas de uma seção (Estoque, Ministério). */
export function MenuSecao<T extends string>({ nome, opcoes, rota, ir, semEscolha }: { nome: string; opcoes: OpcaoMenu<T>[]; rota: string; ir: (r: T) => void; semEscolha?: string }) {
  const [aberto, setAberto] = useState(false)
  const atual = opcoes.find(a => rota === a.id || rota === a.tambem)
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [aberto])
  return (
    <div className="menu-estoque no-print">
      <button className="btn btn-sec" aria-haspopup="true" aria-expanded={aberto} aria-label={nome} onClick={() => setAberto(x => !x)}><Icone nome="mais" tamanho={20} />{atual?.rotulo ?? semEscolha}</button>
      {aberto && <>
        <div className="menu-fundo" onClick={() => setAberto(false)} />
        <ul>{opcoes.map(a => (
          <li key={a.id}><button aria-current={a === atual ? 'page' : undefined} onClick={() => { setAberto(false); ir(a.id) }}>{a.rotulo}</button></li>
        ))}</ul>
      </>}
    </div>
  )
}
