import { useEffect, useRef } from 'react'
import { Escanear } from './Escanear'

/** Leitor de etiqueta em janela por cima da tela. Fechar desliga a câmera. */
export default function LeitorJanela({ siglaPadrao, aoLer, fechar }: { siglaPadrao: string; aoLer: (codigo: string) => void; fechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal?.() }, [])
  return (
    <dialog ref={janela} className="leitor" aria-label="Ler etiqueta" onCancel={e => { e.preventDefault(); fechar() }} onClick={e => { if (e.target === janela.current) fechar() }}>
      <div className="leitor-topo"><h2>Ler etiqueta</h2><button className="btn btn-sec" aria-label="Fechar leitor" onClick={fechar}>✕</button></div>
      <Escanear siglaPadrao={siglaPadrao} aoLer={aoLer} titulo={false} />
    </dialog>
  )
}
