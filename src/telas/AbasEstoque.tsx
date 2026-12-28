import { useEffect, useState } from 'react'
import { Icone } from '../lib/icones'

export type AbaEstoque = 'estoque' | 'emprestimos' | 'agenda' | 'inventario' | 'etiquetas' | 'completar' | 'importar'
export const ROTAS_ESTOQUE: AbaEstoque[] = ['estoque', 'emprestimos', 'agenda', 'inventario', 'etiquetas', 'completar', 'importar']

const ABAS: { id: AbaEstoque; rotulo: string; tambem?: AbaEstoque }[] = [
  { id: 'estoque', rotulo: 'Itens' },
  { id: 'emprestimos', rotulo: 'Reservas e empréstimos', tambem: 'agenda' },
  { id: 'inventario', rotulo: 'Inventário' },
  { id: 'etiquetas', rotulo: 'Etiquetas QR' },
  { id: 'completar', rotulo: 'Completar' },
  { id: 'importar', rotulo: 'Importar' },
]

/** Tudo que é sobre os equipamentos fica dentro do Estoque. */
export function AbasEstoque({ rota, ir, podeImportar }: { rota: string; ir: (r: AbaEstoque) => void; podeImportar: boolean }) {
  const [aberto, setAberto] = useState(false)
  const atual = ABAS.find(a => rota === a.id || rota === a.tambem)
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [aberto])
  return (
    <>
      <div className="menu-estoque no-print">
        <button className="btn btn-sec" aria-haspopup="true" aria-expanded={aberto} aria-label="Menu do estoque" onClick={() => setAberto(x => !x)}><Icone nome="mais" tamanho={20} />{atual?.rotulo}</button>
        {aberto && <>
          <div className="menu-fundo" onClick={() => setAberto(false)} />
          <ul>{ABAS.filter(a => a.id !== 'importar' || podeImportar).map(a => (
            <li key={a.id}><button aria-current={a === atual ? 'page' : undefined} onClick={() => { setAberto(false); ir(a.id) }}>{a.rotulo}</button></li>
          ))}</ul>
        </>}
      </div>
      {(rota === 'emprestimos' || rota === 'agenda') && (
        <div className="chips no-print" role="group" aria-label="Reservas ou empréstimos">
          <button className="chip" aria-pressed={rota === 'emprestimos'} onClick={() => ir('emprestimos')}>Empréstimos (entre ministérios)</button>
          <button className="chip" aria-pressed={rota === 'agenda'} onClick={() => ir('agenda')}>Reservas (marcar data)</button>
        </div>
      )}
    </>
  )
}
