import { useRef, type ReactNode } from 'react'

/** No toque: arrastar para a direita ou esquerda dispara um atalho. Os mesmos atalhos existem dentro do item. */
export function Deslizar({ direita, esquerda, children }: { direita?: { rotulo: string; fazer: () => void }; esquerda?: { rotulo: string; fazer: () => void }; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null)
  const gesto = useRef<{ x: number; y: number; dx: number } | null>(null)
  const arrastou = useRef(false)

  const mover = (dx: number) => {
    const el = caixa.current!
    el.style.setProperty('--dx', `${dx}px`)
    el.dataset.lado = dx > 0 ? 'direita' : dx < 0 ? 'esquerda' : ''
  }
  const soltar = (vale: boolean) => {
    const dx = gesto.current?.dx ?? 0
    gesto.current = null
    mover(0)
    if (vale && Math.abs(dx) >= 70) (dx > 0 ? direita : esquerda)?.fazer()
  }

  return (
    <div ref={caixa} className="deslizar"
      onPointerDown={e => { arrastou.current = false; if (e.pointerType !== 'mouse') gesto.current = { x: e.clientX, y: e.clientY, dx: 0 } }}
      onPointerMove={e => {
        const g = gesto.current
        if (!g) return
        let dx = e.clientX - g.x
        if (!arrastou.current && (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - g.y))) return
        arrastou.current = true
        if ((dx > 0 && !direita) || (dx < 0 && !esquerda)) dx = 0
        g.dx = Math.max(-100, Math.min(100, dx))
        mover(g.dx)
      }}
      onPointerUp={() => soltar(true)} onPointerCancel={() => soltar(false)}
      onClickCapture={e => { if (arrastou.current) { e.stopPropagation(); e.preventDefault() } }}>
      <span className="atalho a-direita" aria-hidden="true">{direita?.rotulo}</span>
      <span className="atalho a-esquerda" aria-hidden="true">{esquerda?.rotulo}</span>
      {children}
    </div>
  )
}
