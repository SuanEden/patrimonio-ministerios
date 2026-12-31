import { useState, type FormEvent } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { dataHoraBR } from '../lib/formato'
import type { Equipamento, Reserva } from '../lib/tipos'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { CampoData } from './Data'

function traduzir(m: string): string {
  if (/já está reservado|depois do início|no máximo 60|etiqueta/.test(m)) return m
  return 'Não foi possível reservar. Confira as datas e tente de novo.'
}

/** Seção de reservas dentro do detalhe do equipamento. */
export function ReservasEquipamento({ ctx, e }: { ctx: Contexto; e: Equipamento }) {
  const [titulo, setTitulo] = useState('')
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  if (e.tipo !== 'patrimonio') return null
  const lista = ctx.reservas.filter(r => r.equipamento_id === e.id)

  async function reservar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    if (!inicio || !fim) return setErro('Informe início e fim.')
    setOcupado(true)
    const { error } = await cliente().from('reservas').insert({
      ministerio_id: ctx.vinculo.ministerio.id, equipamento_id: e.id, titulo: titulo.trim(),
      inicio: new Date(inicio).toISOString(), fim: new Date(fim).toISOString(), membro_id: ctx.vinculo.membroId || null,
    })
    setOcupado(false)
    if (error) return setErro(traduzir(error.message))
    setTitulo(''); setInicio(''); setFim('')
    avisar('Reserva salva')
    await ctx.recarregar()
  }

  async function cancelar(r: Reserva) {
    if (!await confirmarExclusao(`Cancelar a reserva "${r.titulo}"?`, 'Cancelar reserva')) return
    const { error } = await cliente().from('reservas').update({ cancelada: true }).eq('id', r.id)
    if (error) setErro('Não foi possível cancelar.')
    else avisar('Reserva cancelada')
    await ctx.recarregar()
  }

  return (
    <section className="card" aria-labelledby="h-res">
      <h2 id="h-res">Reservas</h2>
      {lista.length === 0 && <p className="muted">Nenhuma reserva futura.</p>}
      <ul className="lista">{lista.map(r => (
        <li key={r.id} className="doc">
          <div className="linha-corpo"><strong>{r.titulo}</strong>
            <span className="muted">{dataHoraBR(r.inicio)} até {dataHoraBR(r.fim)}{r.membro_id && ctx.membros.find(m => m.id === r.membro_id) ? ` · ${ctx.membros.find(m => m.id === r.membro_id)!.nome}` : ''}</span></div>
          {ctx.podeEditar && <button className="btn btn-sec" aria-label={`Cancelar reserva ${r.titulo}`} onClick={() => void cancelar(r)}>Cancelar</button>}
        </li>))}</ul>
      {ctx.podeEditar && (
        <form className="envio" onSubmit={reservar}>
          <label>Evento ou motivo<input required minLength={2} maxLength={120} placeholder="Culto de domingo, Ensaio…" value={titulo} onChange={ev => setTitulo(ev.target.value)} /></label>
          <div className="grade">
            <label>Início<CampoData hora required value={inicio} onChange={ev => setInicio(ev.target.value)} /></label>
            <label>Fim<CampoData hora required value={fim} onChange={ev => setFim(ev.target.value)} /></label>
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Reservando…' : 'Reservar'}</button></div>
        </form>
      )}
    </section>
  )
}

/** Agenda geral de reservas do ministério. */
export function Agenda({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const porDia = new Map<string, Reserva[]>()
  for (const r of ctx.reservas) {
    const dia = new Date(r.inicio).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })
    porDia.set(dia, [...(porDia.get(dia) ?? []), r])
  }
  return (
    <>
      <h2>Agenda de reservas</h2>
      {ctx.reservas.length === 0 && <div className="card"><p>Nenhuma reserva futura. Para reservar, abra um equipamento no Estoque.</p></div>}
      {[...porDia].map(([dia, rs]) => (
        <section key={dia} className="card"><h2>{dia}</h2>
          <ul className="lista">{rs.map(r => {
            const e = ctx.equipamentos.find(x => x.id === r.equipamento_id)
            return <li key={r.id}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: r.equipamento_id })}>
              <span className="linha-corpo"><strong>{e?.nome ?? 'Equipamento'} · {r.titulo}</strong>
                <span className="muted">{dataHoraBR(r.inicio)} até {dataHoraBR(r.fim)}</span></span></button></li>
          })}</ul>
        </section>
      ))}
    </>
  )
}
