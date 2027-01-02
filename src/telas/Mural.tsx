import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarEventos, cliente } from '../lib/dados'
import { diaHora, meus, proximos, type Evento } from '../lib/escalas'
import { agendaProxima, passos } from '../lib/inicio'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { linkWhatsApp } from '../lib/orcamento'
import type { Registro } from '../lib/rotinas'

interface Convite { id: string; nome: string; instrumento: string | null; evento_id: string }
const lista = <T,>(d: unknown) => Array.isArray(d) ? d as T[] : []
const lerVisto = (chave: string) => { try { return localStorage.getItem(chave) === '1' } catch { return true } }

/** No Início: guia da primeira entrada, o que espera por você, avisos e próximos eventos. */
export function Mural({ ctx, abrir }: { ctx: Contexto; abrir: () => void }) {
  const m = ctx.vinculo.ministerio, eu = ctx.vinculo.membroId
  const chave = `guia-visto-${eu || 'pastor'}`
  const [visto, setVisto] = useState(() => lerVisto(chave))
  const [eventos, setEventos] = useState<Evento[]>([])
  const [avisos, setAvisos] = useState<Registro[]>([])
  const [convites, setConvites] = useState<Convite[]>([])
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const a = await cliente().from('registros').select('*').eq('ministerio_id', m.id).eq('tipo', 'aviso').order('criado_em', { ascending: false })
    setAvisos(lista<Registro>(a.data))
    if (ctx.ehLider) {
      const c = await cliente().from('evento_nomes').select('id, nome, instrumento, evento_id').eq('ministerio_id', m.id).eq('estado', 'aguardando').is('saiu_em', null)
      setConvites(lista<Convite>(c.data))
    }
  }, [m.id, ctx.ehLider])
  useEffect(() => {
    void carregar().catch(() => undefined)
    carregarEventos(m.id).then(l => setEventos(lista<Evento>(l))).catch(() => undefined)
  }, [carregar, m.id])

  // A próxima já aparece no cartão do topo, com os botões.
  const semResposta = meus(proximos(eventos), eu).slice(1).filter(e => e.escalas.some(s => s.membro_id === eu && !s.resposta))
  const vem = agendaProxima(eventos)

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

      {(semResposta.length > 0 || convites.length > 0) && <section className="card mural espera" aria-label="Esperando você">
        <h2>Esperando você</h2>
        <ul>
          {semResposta.slice(0, 3).map(e => <li key={e.id}><button type="button" onClick={abrir}><b>Confirmar presença</b><small>{e.nome} · {diaHora(e.inicio)}</small></button></li>)}
          {convites.map(c => <li key={c.id}><button type="button" onClick={abrir}><b>Aprovar convidado: {c.nome}</b><small>{c.instrumento || 'na escala'}</small></button></li>)}
        </ul>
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

      <section className="card mural" aria-label="Próximos eventos">
        <h2>Próximos eventos</h2>
        <ul>{vem.map(x => <li key={x.quando.toISOString() + x.nome}><button type="button" onClick={abrir}><b>{x.nome}</b><small>{diaHora(x.quando.toISOString())}</small></button></li>)}</ul>
      </section>
    </>
  )
}
