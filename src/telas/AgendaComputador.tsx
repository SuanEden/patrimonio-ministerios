import { useState, type ReactNode } from 'react'
import type { Contexto } from '../lib/contexto'
import { postosDe, type Fixo } from '../lib/agenda'
import { diaHora, mensagemEscala, postosDaEscala, proximos, type Evento } from '../lib/escalas'
import { linkWhatsApp } from '../lib/orcamento'

type Visao = 'mes' | 'lista'
interface Item { chave: string; nome: string; data: Date; evento?: Evento; fixo?: Fixo }

const VISOES: [Visao, string][] = [['mes', 'Mês'], ['lista', 'Lista']]
const CHAVE = 'agenda-visao'
const curto = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const somar = (d: Date, dias: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias)

interface Props {
  extra?: ReactNode
  ctx: Contexto
  eventos: Evento[]
  fixos: Fixo[]
  nomes: Map<string, string>
  ver: (id: string) => void
  montar: (alvo: { id?: string; fixo?: Fixo }) => void
}

/** No computador: a agenda em mês ou em lista, com o evento escolhido ao lado. */
export function AgendaComputador({ extra, ctx, eventos, fixos, nomes, ver, montar }: Props) {
  const [visao, setVisao] = useState<Visao>(() => localStorage.getItem(CHAVE) === 'lista' ? 'lista' : 'mes')
  const [soMinhas, setSoMinhas] = useState(false)
  const [passo, setPasso] = useState(0)
  const [escolha, setEscolha] = useState('')
  const m = ctx.vinculo.ministerio
  const eu = ctx.vinculo.membroId
  const hoje = somar(new Date(), 0)

  const trocar = (v: Visao) => { setVisao(v); setPasso(0); localStorage.setItem(CHAVE, v) }

  const todos: Item[] = [
    ...eventos.map(e => ({ chave: e.id, nome: e.nome, data: new Date(e.inicio), evento: e })),
    ...fixos.map(f => ({ chave: f.inicio.toISOString(), nome: f.nome, data: f.inicio, fixo: f })),
  ].filter((i: Item) => !soMinhas || i.evento?.escalas.some(s => s.membro_id === eu))
    .sort((a, b) => a.data.getTime() - b.data.getTime())
  const futurosIds = new Set(proximos(eventos).map(e => e.id))
  const daLista = todos.filter(i => i.evento ? futurosIds.has(i.evento.id) : true).slice(0, 12)

  const mes = new Date(hoje.getFullYear(), hoje.getMonth() + passo, 1)
  const inicioGrade = somar(mes, -mes.getDay())
  const diasNoMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const dias = Array.from({ length: Math.ceil((mes.getDay() + diasNoMes) / 7) * 7 }, (_, i) => somar(inicioGrade, i))
  const doDia = (d: Date) => todos.filter(i => i.data.toDateString() === d.toDateString())

  const visiveis = visao === 'lista' ? daLista : dias.filter(d => d.getMonth() === mes.getMonth()).flatMap(doDia)
  const item = visiveis.find(i => i.chave === escolha) ?? visiveis.find(i => i.data >= hoje) ?? visiveis[0]

  /** O que falta em cada evento. */
  const situacao = (i: Item): { texto: string; atencao: boolean } => {
    const e = i.evento
    if (!e || !e.escalas.length) return { texto: 'sem escala', atencao: true }
    const faltam = postosDe(m.nome, e.nome, e.inicio).reduce((s, p) => s + Math.max(0, (p.vagas ?? 0) - e.escalas.filter(x => x.funcao === p.nome).length), 0)
    if (faltam) return { texto: `faltam ${faltam}`, atencao: true }
    const recusas = e.escalas.filter(s => s.resposta === 'nao').length
    if (recusas) return { texto: `${recusas} não ${recusas === 1 ? 'pode' : 'podem'}`, atencao: true }
    return { texto: `${e.escalas.filter(s => s.resposta === 'vai').length} de ${e.escalas.length}`, atencao: false }
  }

  // Laranja só para evento criado; culto fixo sem escala fica tracejado, para não pintar o mês todo.
  const marca = (i: Item) => (
    <button key={i.chave} type="button" className={i.fixo ? 'ag-marca vazio' : situacao(i).atencao ? 'ag-marca atencao' : 'ag-marca'} aria-pressed={item?.chave === i.chave}
      aria-label={`${i.nome}, ${diaHora(i.data.toISOString())}, ${situacao(i).texto}`} onClick={() => setEscolha(i.chave)}>
      <span>{i.nome}</span>
    </button>
  )

  const ev = item?.evento
  const postos = ev ? postosDaEscala(postosDe(m.nome, ev.nome, ev.inicio), ev.escalas) : []

  return (
    <>
      <div className="ag-controles titulo-linha">
        <h1>Agenda</h1>
        <div className="chips" role="group" aria-label="Visão da agenda">
          {VISOES.map(([v, r]) => <button key={v} type="button" className="chip" aria-pressed={visao === v} onClick={() => trocar(v)}>{r}</button>)}
        </div>
        {visao !== 'lista' && <div className="ag-passo">
          <button type="button" className="chip" aria-label="Anterior" onClick={() => setPasso(p => p - 1)}>‹</button>
          <strong>{mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</strong>
          <button type="button" className="chip" aria-label="Próximo" onClick={() => setPasso(p => p + 1)}>›</button>
        </div>}
        <div className="chips ag-filtro" role="group" aria-label="Filtro">
          <button type="button" className="chip" aria-pressed={soMinhas} onClick={() => setSoMinhas(true)}>Minhas</button>
          <button type="button" className="chip" aria-pressed={!soMinhas} onClick={() => setSoMinhas(false)}>Todas</button>
        </div>
        {extra}
      </div>
      <div className={item ? 'ag-grade com-painel' : 'ag-grade'}>
        {visao === 'lista' && (daLista.length === 0 ? <p className="card muted">Nenhum evento marcado.</p> : <ul className="card bilhetes">
          {daLista.map(i => <li key={i.chave}>
            <button type="button" aria-pressed={item?.chave === i.chave} onClick={() => setEscolha(i.chave)}>
              <span className="bilhete-dia"><small>{curto(i.data)}</small><b>{String(i.data.getDate()).padStart(2, '0')}</b></span>
              <span className="bilhete-nome"><b>{i.nome}</b><small>{hora(i.data)}{i.evento?.escalas.some(s => s.membro_id === eu) && ` · você é ${i.evento.escalas.filter(s => s.membro_id === eu).map(s => s.funcao).join(' e ')}`}</small></span>
              <span className={i.evento && situacao(i).atencao ? 'bilhete-acao forte' : 'bilhete-acao'}>{situacao(i).texto}</span>
            </button>
          </li>)}
        </ul>)}
        {visao !== 'lista' && <div className="card ag-dias">
          {dias.slice(0, 7).map(d => <strong key={d.getDay()}>{curto(d)}</strong>)}
          {dias.map(d => <div key={d.toISOString()} className={d.getTime() === hoje.getTime() ? 'ag-dia hoje' : 'ag-dia'}>
            {d.getMonth() === mes.getMonth() && <><b>{d.getDate()}</b>{doDia(d).map(marca)}</>}
          </div>)}
        </div>}
        {item && <aside className="painel-proximo" aria-label="Evento escolhido">
          <div>
            <small>{curto(item.data)} {item.data.getDate()}/{item.data.getMonth() + 1} · {hora(item.data)}</small>
            <h2>{item.nome}</h2>
            <small>{ev?.escalas.length ? `${ev.escalas.filter(s => s.resposta === 'vai').length} de ${ev.escalas.length} confirmados` : 'Ainda sem escala'}</small>
          </div>
          {postos.length > 0 && <dl>{postos.map(p => {
            const gente = ev!.escalas.filter(s => s.funcao === p.nome)
            return <div key={p.nome}><dt>{p.nome}</dt><dd>{gente.map(s => (nomes.get(s.membro_id) ?? 'Alguém').split(' ')[0] + (s.resposta === 'nao' ? ' (não pode)' : '')).join(', ') || 'falta'}</dd></div>
          })}</dl>}
          <div className="ag-acoes">
            {ctx.podeEscalar && <button type="button" className="principal" onClick={() => montar(ev ? { id: ev.id } : { fixo: item.fixo })}>{ev?.escalas.length ? 'Alterar escala' : 'Montar escala'}</button>}
            {ev && <button type="button" onClick={() => ver(ev.id)}>Abrir evento</button>}
            {ev && ev.escalas.length > 0 && <a href={linkWhatsApp(mensagemEscala(ev, nomes, m.nome, postosDe(m.nome, ev.nome, ev.inicio)))} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>}
          </div>
        </aside>}
      </div>
    </>
  )
}
