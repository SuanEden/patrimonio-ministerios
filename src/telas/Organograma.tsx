import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { iniciais } from '../lib/comQuem'
import { corDe } from '../lib/cores'
import { cliente } from '../lib/dados'
import { niveis, type Pessoa } from '../lib/organograma'
import type { Membro } from '../lib/tipos'

/** Organograma que se arrasta e aproxima. Toque numa pessoa para ver quem trabalha com ela. */
export function Organograma({ membros, extra }: { membros: Membro[]; extra?: (membroId: string) => ReactNode }) {
  const [pastores, setPastores] = useState<string[]>([])
  const [zoom, setZoom] = useState(1)
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const arraste = useRef<{ x: number; y: number; l: number; t: number } | null>(null)

  useEffect(() => {
    let vivo = true
    void Promise.resolve(cliente().rpc('nomes_pastores')).then(({ data }) => { if (vivo && Array.isArray(data)) setPastores(data as string[]) }).catch(() => undefined)
    return () => { vivo = false }
  }, [])

  const lista = niveis(membros, pastores)
  // Abre no meio do desenho.
  useEffect(() => { const q = quadro.current; if (q) q.scrollLeft = (q.scrollWidth - q.clientWidth) / 2 }, [lista.length, zoom])

  const nivel = lista.findIndex(n => n.pessoas.some(p => p.id === escolhida))
  const pessoa = lista[nivel]?.pessoas.find(p => p.id === escolhida)
  const colegas = pessoa ? lista[nivel].pessoas.filter(p => p.id !== pessoa.id) : []

  // O mouse arrasta o desenho; no celular o dedo já rola sozinho.
  const pegar = (e: PointerEvent) => { const q = quadro.current; if (q && e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('button')) { arraste.current = { x: e.clientX, y: e.clientY, l: q.scrollLeft, t: q.scrollTop }; q.setPointerCapture?.(e.pointerId) } }
  const mover = (e: PointerEvent) => { const a = arraste.current, q = quadro.current; if (a && q) { q.scrollLeft = a.l - (e.clientX - a.x); q.scrollTop = a.t - (e.clientY - a.y) } }
  const soltar = () => { arraste.current = null }

  const cartao = (p: Pessoa, i: number) => (
    <button key={p.id} className="org-cartao" aria-pressed={escolhida === p.id} onClick={() => setEscolhida(escolhida === p.id ? null : p.id)}>
      <span className="iniciais" style={{ ['--cat' as string]: corDe(p.nome) }} aria-hidden="true">{iniciais(p.nome)}</span>
      <span><strong>{p.nome}</strong><small>{p.cargo}</small>{p.funcao && <small>{p.funcao}</small>}</span>
      {lista[i + 1] && <em title="Membros no nível abaixo">👥 {lista[i + 1].pessoas.length}</em>}
    </button>
  )

  return (
    <div className="org">
      <div className="org-zoom no-print" role="group" aria-label="Aproximar">
        <button className="btn btn-sec" aria-label="Diminuir" disabled={zoom <= .6} onClick={() => setZoom(z => Math.round((z - .2) * 10) / 10)}>−</button>
        <button className="btn btn-sec" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button className="btn btn-sec" aria-label="Aumentar" disabled={zoom >= 1.6} onClick={() => setZoom(z => Math.round((z + .2) * 10) / 10)}>+</button>
      </div>
      <div className="org-quadro" ref={quadro} onPointerDown={pegar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
        <div className="org-arvore" style={{ zoom }}>
          {lista.map((n, i) => (
            <section key={n.titulo} aria-label={n.titulo} className={n.pessoas.length > 1 ? 'varios' : undefined}>
              <ul>{n.pessoas.map(p => <li key={p.id}>{cartao(p, i)}</li>)}</ul>
            </section>
          ))}
        </div>
      </div>
      {pessoa && <section className="card org-perfil" aria-label={`Perfil de ${pessoa.nome}`}>
        <span className="iniciais grande" style={{ ['--cat' as string]: corDe(pessoa.nome) }} aria-hidden="true">{iniciais(pessoa.nome)}</span>
        <h2>{pessoa.nome}</h2>
        <p className="muted">{[pessoa.cargo, pessoa.funcao].filter(Boolean).join(' · ')}</p>
        {pessoa.telefone && <a className="btn btn-sec" href={`tel:${pessoa.telefone.replace(/[^\d+]/g, '')}`}>Ligar · {pessoa.telefone}</a>}
        {extra && membros.some(m => m.id === pessoa.id) && extra(pessoa.id)}
        {colegas.length > 0 && <>
          <h3 className="secao-titulo">{pessoa.nome.split(' ')[0]} trabalha com</h3>
          <div className="org-colegas">{colegas.map(c => <button key={c.id} onClick={() => setEscolhida(c.id)}>
            <span className="iniciais" style={{ ['--cat' as string]: corDe(c.nome) }} aria-hidden="true">{iniciais(c.nome)}</span>
            <strong>{c.nome}</strong><small>{c.funcao || c.cargo}</small></button>)}</div>
        </>}
      </section>}
    </div>
  )
}
