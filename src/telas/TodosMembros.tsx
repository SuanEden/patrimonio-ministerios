import { useEffect, useState } from 'react'
import { iniciais } from '../lib/comQuem'
import { corDe } from '../lib/cores'
import { cliente } from '../lib/dados'
import { CARGO_GERAL, PAPEL } from '../lib/formato'
import type { Vinculo } from '../lib/tipos'

interface Linha { id: string; ministerio_id: string; nome: string; email: string | null; papel: string; ativo: boolean }

/** Membros separados por ministério, para a liderança geral. Tocar numa pessoa abre a ficha dela, no ministério dela. */
export function TodosMembros({ vinculos, abrirMinisterio }: { vinculos: Vinculo[]; abrirMinisterio: (id: string, membroId: string) => void }) {
  const [linhas, setLinhas] = useState<Linha[] | null>(null)
  const [gerais, setGerais] = useState<Map<string, string>>(new Map())
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vivo = true
    void (async () => {
      const [m, g, p] = await Promise.all([
        cliente().from('membros').select('id, ministerio_id, nome, email, papel, ativo').order('nome').limit(5000),
        cliente().rpc('lideranca_geral'),
        cliente().from('pastores').select('user_id, email'),
      ])
      if (!vivo) return
      if (m.error) return setErro('Não foi possível carregar os membros. Confira a conexão.')
      const lideres = Array.isArray(g.data) ? (g.data as { user_id: string; cargo: string }[]) : []
      const emails = Array.isArray(p.data) ? (p.data as { user_id: string; email: string | null }[]) : []
      setGerais(new Map(emails.flatMap(x => {
        const cargo = lideres.find(l => l.user_id === x.user_id)?.cargo
        return x.email && cargo ? [[x.email.toLowerCase(), CARGO_GERAL[cargo]] as [string, string]] : []
      })))
      setLinhas(m.data as Linha[])
    })()
    return () => { vivo = false }
  }, [])

  if (erro) return <p className="erro" role="alert">{erro}</p>
  if (!linhas) return <p className="muted" role="status">Carregando…</p>
  return (
    <>
      {vinculos.map(v => {
        const dele = linhas.filter(l => l.ministerio_id === v.ministerio.id)
        return <section key={v.ministerio.id} aria-label={v.ministerio.nome}>
          <h2 className="secao-titulo">{v.ministerio.nome} · {dele.length}</h2>
          {dele.length === 0 && <p className="muted">Nenhum membro.</p>}
          <ul className="lista membros-curtos">{dele.map(l => (
            <li key={l.id} className="card membro pessoa">
              <button type="button" className="pessoa-topo" aria-haspopup="dialog" onClick={() => abrirMinisterio(v.ministerio.id, l.id)}>
                <span className="pessoa-letras" style={{ background: corDe(l.nome) }} aria-hidden="true">{iniciais(l.nome)}</span>
                <span className="linha-corpo"><strong>{l.nome}</strong>
                  <span className="muted">{gerais.get(l.email?.toLowerCase() ?? '') ?? PAPEL[l.papel]}{l.ativo ? '' : ' · Inativo'}</span></span>
              </button>
            </li>
          ))}</ul>
        </section>
      })}
    </>
  )
}
