import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { passos } from '../lib/inicio'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { linkWhatsApp } from '../lib/orcamento'
import type { Registro } from '../lib/rotinas'

const lista = <T,>(d: unknown) => Array.isArray(d) ? d as T[] : []
const lerVisto = (chave: string) => { try { return localStorage.getItem(chave) === '1' } catch { return true } }

/** No Início: guia da primeira entrada e avisos do ministério. */
export function Mural({ ctx }: { ctx: Contexto }) {
  const m = ctx.vinculo.ministerio, eu = ctx.vinculo.membroId
  const chave = `guia-visto-${eu || 'pastor'}`
  const [visto, setVisto] = useState(() => lerVisto(chave))
  const [avisos, setAvisos] = useState<Registro[]>([])
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const a = await cliente().from('registros').select('*').eq('ministerio_id', m.id).eq('tipo', 'aviso').order('criado_em', { ascending: false })
    setAvisos(lista<Registro>(a.data))
  }, [m.id])
  useEffect(() => { void carregar().catch(() => undefined) }, [carregar])

  function entendi() { try { localStorage.setItem(chave, '1') } catch { /* sem armazenamento */ } setVisto(true) }
  async function publicar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    const { error } = await cliente().from('registros').insert({ ministerio_id: m.id, tipo: 'aviso', texto: texto.trim() })
    if (error) return setErro('Não foi possível publicar o aviso. Se é a primeira vez, falta rodar no Supabase a atualização das rotinas.')
    setTexto(''); avisar('Aviso publicado'); await carregar()
  }
  async function tirar(a: Registro) {
    if (!await confirmarExclusao('Tirar este aviso?', 'Tirar')) return
    await cliente().from('registros').delete().eq('id', a.id)
    await carregar()
  }

  return (
    <>
      {!visto && <section className="card mural guia" aria-label="Primeiros passos">
        <h2>Primeiros passos</h2>
        <ol>{passos(ctx.ehLider, ctx.podeEscalar).map(p => <li key={p}>{p}</li>)}</ol>
        <button type="button" className="btn" onClick={entendi}>Entendi</button>
      </section>}

      {(avisos.length > 0 || ctx.podeEditar) && <section className="card mural" aria-label="Avisos do ministério">
        <h2>Avisos</h2>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <ul>{avisos.slice(0, 4).map(a => <li key={a.id} className="aviso-item">
          <span>{a.texto}<small>{[a.autor, new Date(a.criado_em).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}</small></span>
          <a className="btn btn-sec" href={linkWhatsApp(`*Aviso · ${m.nome}*\n\n${a.texto}`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          {ctx.podeEditar && <button type="button" className="tirar-nome" aria-label="Tirar aviso" onClick={() => void tirar(a)}>✕</button>}
        </li>)}</ul>
        {ctx.podeEditar && <details><summary>+ Novo aviso</summary><form className="rotina-novo" onSubmit={publicar}>
          <label>Aviso para o ministério<textarea required rows={2} maxLength={500} value={texto} onChange={e => setTexto(e.target.value)} /></label>
          <button className="btn">Publicar aviso</button>
        </form></details>}
      </section>}

    </>
  )
}
