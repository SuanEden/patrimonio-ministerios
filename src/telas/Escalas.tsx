import { NoTopo } from './NoTopo'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarEventos, cliente } from '../lib/dados'
import { diaHora, mensagemEscala, meus, participacao, proximos, sobre, TIPOS_EVENTO, type Escalado, type Evento } from '../lib/escalas'
import { linkWhatsApp } from '../lib/orcamento'
import { separarFuncoes } from '../lib/funcoes'
import { iniciais } from '../lib/comQuem'
import { corDe } from '../lib/cores'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { CampoData } from './Data'
import { Seletor } from './Seletor'

type Tela = { t: 'lista' } | { t: 'ver'; id: string } | { t: 'editar'; id?: string } | { t: 'participacao' }

export function Escalas({ ctx }: { ctx: Contexto }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [tela, setTela] = useState<Tela>({ t: 'lista' })
  const [erro, setErro] = useState('')
  const m = ctx.vinculo.ministerio
  const eu = ctx.vinculo.membroId
  const nomes = new Map(ctx.membros.map(x => [x.id, x.nome]))

  const carregar = useCallback(async () => {
    try { setEventos(await carregarEventos(m.id)); setErro('') }
    catch { setErro('Não foi possível carregar as escalas.') }
  }, [m.id])
  useEffect(() => { void carregar() }, [carregar])

  const ir = (t: Tela) => { setTela(t); window.scrollTo(0, 0) }
  const voltar = <button className="btn btn-sec" onClick={() => ir({ t: 'lista' })}>← Escalas</button>

  if (!eventos) return <><h1>Escalas</h1>{erro ? <p className="erro" role="alert">{erro}</p> : <p className="muted" role="status">Carregando…</p>}</>

  if (tela.t === 'editar') {
    const atual = eventos.find(e => e.id === tela.id)
    return <Montar ctx={ctx} eventos={eventos} atual={atual} voltar={voltar} salvo={async id => { await carregar(); ir({ t: 'ver', id }) }} />
  }

  if (tela.t === 'participacao') return <Participacao ctx={ctx} eventos={eventos} voltar={voltar} />

  const ev = tela.t === 'ver' ? eventos.find(e => e.id === tela.id) : undefined
  if (ev) {
    const texto = mensagemEscala(ev, nomes, m.nome)
    const excluir = async () => {
      if (!await confirmarExclusao(`Excluir "${ev.nome}" e a escala dele?`, 'Excluir')) return
      const { error } = await cliente().from('eventos').delete().eq('id', ev.id)
      if (error) return setErro('Não foi possível excluir.')
      avisar('Evento excluído'); await carregar(); ir({ t: 'lista' })
    }
    return (
      <>
        {voltar}
        <h1>Escala</h1>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <section className="card escala-cartao" aria-label={ev.nome}>
          <header>
            <span className="evento-data" aria-hidden="true"><b>{new Date(ev.inicio).getDate()}</b><small>{new Date(ev.inicio).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></span>
            <div><h2>{ev.nome}</h2><span>{diaHora(ev.inicio)} · {m.nome}</span></div>
          </header>
          <ul>{[...new Set(ev.escalas.map(s => s.funcao))].map(f => <li key={f}>
            <small>{f}</small>
            <div>{ev.escalas.filter(s => s.funcao === f).map(s => { const n = nomes.get(s.membro_id) ?? 'Alguém'; return <span key={s.membro_id} className="pessoa-escalada"><i style={{ ['--cat' as string]: corDe(n) }} aria-hidden="true">{iniciais(n)}</i>{n}</span> })}</div>
          </li>)}</ul>
          {ev.escalas.length === 0 && <p className="muted">Ninguém escalado ainda.</p>}
          {ev.recado && <p className="recado">{ev.recado}</p>}
          <details><summary>Ver a mensagem do WhatsApp</summary><pre className="mensagem-zap">{texto.replace(/\*/g, '')}</pre></details>
        </section>
        <div className="acoes escala-acoes">
          <a className="btn" href={linkWhatsApp(texto)} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
          <button className="btn btn-sec" onClick={() => void navigator.clipboard.writeText(texto).then(() => avisar('Mensagem copiada'), () => setErro('Não foi possível copiar.'))}>Copiar mensagem</button>
          {ctx.podeEscalar && <button className="btn btn-sec" onClick={() => ir({ t: 'editar', id: ev.id })}>Editar</button>}
          {ctx.podeEscalar && <button className="btn btn-perigo" onClick={() => void excluir()}>Excluir</button>}
        </div>
      </>
    )
  }

  const futuros = proximos(eventos)
  const minhas = meus(futuros, eu)
  const funcoes = (e: Evento) => e.escalas.filter(s => s.membro_id === eu).map(s => s.funcao).join(', ')
  const linha = (e: Evento, direita: string) => {
    const d = new Date(e.inicio)
    const gente = [...new Set(e.escalas.map(s => s.membro_id))]
    return (
      <li key={e.id}><button className="evento" onClick={() => ir({ t: 'ver', id: e.id })}>
        <span className="evento-data" aria-hidden="true"><b>{d.getDate()}</b><small>{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></span>
        <span className="linha-corpo"><strong>{e.nome}</strong><span className="muted">{diaHora(e.inicio)}</span>
          {gente.length > 0 && <span className="evento-gente" aria-hidden="true">{gente.slice(0, 5).map(id => <i key={id} style={{ ['--cat' as string]: corDe(nomes.get(id)) }}>{iniciais(nomes.get(id) ?? '?')}</i>)}{gente.length > 5 && <i>+{gente.length - 5}</i>}</span>}</span>
        <span className="linha-fim">{direita}</span></button></li>
    )
  }
  const pessoas = (e: Evento) => { const n = new Set(e.escalas.map(s => s.membro_id)).size; return n === 1 ? '1 membro' : `${n} membros` }
  const passados = eventos.filter(e => !futuros.includes(e)).sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 10)

  return (
    <>
      <h1>Escalas</h1>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes">
        {ctx.podeEscalar && <NoTopo><button className="btn" onClick={() => ir({ t: 'editar' })}>+ Novo evento</button></NoTopo>}
        <button className="btn btn-sec" onClick={() => ir({ t: 'participacao' })}>Participação</button>
      </div>
      {minhas[0] && <button className="proxima-escala" onClick={() => ir({ t: 'ver', id: minhas[0].id })}>
        <small>Sua próxima</small><b>{minhas[0].nome}</b><span>{diaHora(minhas[0].inicio)} · {funcoes(minhas[0])}</span></button>}
      {minhas.length > 1 && <><h2 className="secao-titulo">Depois</h2><ul className="lista">{minhas.slice(1).map(e => linha(e, funcoes(e)))}</ul></>}
      <h2 className="secao-titulo">Todos os eventos</h2>
      {futuros.length === 0 && <div className="card"><p className="muted">Nenhum evento marcado.</p></div>}
      <ul className="lista">{futuros.map(e => linha(e, pessoas(e)))}</ul>
      {passados.length > 0 && <details className="card passados"><summary>Já aconteceram</summary><ul className="lista">{passados.map(e => linha(e, pessoas(e)))}</ul></details>}
    </>
  )
}

function Montar({ ctx, eventos, atual, voltar, salvo }: { ctx: Contexto; eventos: Evento[]; atual?: Evento; voltar: React.ReactNode; salvo: (id: string) => Promise<void> }) {
  const ini = atual ? new Date(atual.inicio) : null
  const [nome, setNome] = useState(atual?.nome ?? '')
  const [dia, setDia] = useState(ini ? ini.toLocaleDateString('en-CA') : '')
  const [hora, setHora] = useState(ini ? ini.toTimeString().slice(0, 5) : '18:00')
  const [recado, setRecado] = useState(atual?.recado ?? '')
  const [escolhidos, setEscolhidos] = useState<Escalado[]>(atual?.escalas ?? [])
  const [outra, setOutra] = useState({ membro: '', funcao: '' })
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const ativos = ctx.membros.filter(m => m.ativo)
  const inicio = dia && hora ? new Date(`${dia}T${hora}:00`).toISOString() : ''

  const funcoesDe = (f: string | null | undefined) => { const l = separarFuncoes(f); return l.length ? l : ['Sem função'] }
  const funcoes = [...new Set([...ativos.flatMap(m => funcoesDe(m.funcao)), ...escolhidos.map(s => s.funcao)])].sort((a, b) => Number(a === 'Sem função') - Number(b === 'Sem função') || a.localeCompare(b))
  const tem = (membro: string, funcao: string) => escolhidos.some(s => s.membro_id === membro && s.funcao === funcao)
  const alternar = (membro_id: string, funcao: string) => setEscolhidos(l => tem(membro_id, funcao) ? l.filter(s => !(s.membro_id === membro_id && s.funcao === funcao)) : [...l, { membro_id, funcao }])

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    if (nome.trim().length < 2) return setErro('Dê um nome ao evento.')
    if (!inicio) return setErro('Escolha o dia e a hora.')
    setOcupado(true)
    const c = cliente(), m = ctx.vinculo.ministerio.id
    const dados = { nome: nome.trim(), inicio, recado: recado.trim() || null }
    let id = atual?.id
    const r = id ? await c.from('eventos').update(dados).eq('id', id) : await c.from('eventos').insert({ ...dados, ministerio_id: m }).select('id').single()
    if (r.error) { setOcupado(false); return setErro('Não foi possível salvar o evento.') }
    id ??= (r.data as unknown as { id: string }).id
    // Grava só a diferença, para não perder a escala se algo falhar no meio.
    const antes = atual?.escalas ?? []
    const novos = escolhidos.filter(s => !antes.some(a => a.membro_id === s.membro_id && a.funcao === s.funcao))
    const tirados = antes.filter(a => !tem(a.membro_id, a.funcao))
    let falhou = false
    if (novos.length) falhou = !!(await c.from('escalas').insert(novos.map(s => ({ evento_id: id, ministerio_id: m, membro_id: s.membro_id, funcao: s.funcao })))).error
    for (const t of tirados) falhou = !!(await c.from('escalas').delete().eq('evento_id', id).eq('membro_id', t.membro_id).eq('funcao', t.funcao)).error || falhou
    setOcupado(false)
    if (falhou) return setErro('O evento foi salvo, mas a escala não por completo. Abra o evento e confira.')
    avisar('Escala salva')
    await salvo(id)
  }

  return (
    <>
      {voltar}
      <h1>{atual ? 'Editar evento' : 'Novo evento'}</h1>
      <form className="form-grande" onSubmit={salvar}>
        <div className="chips" role="group" aria-label="Tipo de evento">{TIPOS_EVENTO.slice(0, 3).map(t => <button type="button" key={t} className="chip" aria-pressed={nome === t} onClick={() => setNome(t)}>{t}</button>)}</div>
        <div className="card">
          <label>Nome do evento<input required maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
          <div className="grade">
            <label>Dia<CampoData value={dia} onChange={e => setDia(e.target.value)} /></label>
            <label>Hora<input type="time" required value={hora} onChange={e => setHora(e.target.value)} /></label>
          </div>
        </div>
        {funcoes.map(f => {
          const gente = ativos.filter(m => funcoesDe(m.funcao).includes(f) || tem(m.id, f))
          return (
            <fieldset key={f} className="funcao">
              <legend>{f}</legend>
              {gente.map(m => (
                <button type="button" key={m.id} className="linha" aria-pressed={tem(m.id, f)} onClick={() => alternar(m.id, f)}>
                  <span className="linha-corpo"><strong>{m.nome}</strong><span className="muted">{inicio ? sobre(eventos, m.id, inicio, atual?.id) : ''}</span></span>
                  <span className="marca-escala" aria-hidden="true">{tem(m.id, f) ? '✓' : '+'}</span></button>
              ))}
            </fieldset>
          )
        })}
        <details className="card">
          <summary>Escalar em outra função</summary>
          <div className="grade">
            <label>Membro<Seletor value={outra.membro} onChange={e => setOutra({ ...outra, membro: e.target.value })}><option value="">Escolha…</option>{ativos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</Seletor></label>
            <label>Função<input maxLength={60} placeholder="Câmera, áudio…" value={outra.funcao} onChange={e => setOutra({ ...outra, funcao: e.target.value })} /></label>
          </div>
          <button type="button" className="btn btn-sec" disabled={!outra.membro || !outra.funcao.trim()} onClick={() => { if (!tem(outra.membro, outra.funcao.trim())) alternar(outra.membro, outra.funcao.trim()); setOutra({ membro: '', funcao: '' }) }}>Colocar na escala</button>
        </details>
        <label>Recado para o grupo (opcional)<textarea rows={2} maxLength={500} placeholder="Chegar 30 min antes…" value={recado} onChange={e => setRecado(e.target.value)} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes fixar-acoes"><button className="btn" disabled={ocupado} aria-busy={ocupado}>{ocupado ? 'Salvando…' : 'Salvar escala'}</button></div>
      </form>
    </>
  )
}

function Participacao({ ctx, eventos, voltar }: { ctx: Contexto; eventos: Evento[]; voltar: React.ReactNode }) {
  const [dias, setDias] = useState(30)
  const ativos = ctx.membros.filter(m => m.ativo)
  const p = participacao(eventos, ativos.map(m => m.id), dias)
  const nome = (id: string) => ativos.find(m => m.id === id)?.nome ?? ''
  const max = Math.max(1, ...p.linhas.map(l => l.vezes))
  const parado = p.eventos > 0 ? [...p.linhas].reverse().find(l => l.vezes === 0) : undefined
  return (
    <>
      {voltar}
      <h1>Participação</h1>
      <div className="chips" role="group" aria-label="Período">{([[30, '30 dias'], [90, '3 meses'], [365, 'Ano']] as const).map(([d, r]) => <button key={d} className="chip" aria-pressed={dias === d} onClick={() => setDias(d)}>{r}</button>)}</div>
      <div className="tres">
        <div className="card"><small>Eventos</small><b>{p.eventos}</b></div>
        <div className="card"><small>Membros</small><b>{ativos.length}</b></div>
        <div className="card"><small>Sem servir</small><b>{p.semServir}</b></div>
      </div>
      <ol className="ranking">{p.linhas.map((l, i) => (
        <li key={l.membro_id} className={l.vezes === 0 ? 'parado' : undefined}>
          <span className="posicao" aria-hidden="true">{l.vezes > 0 ? i + 1 : '–'}</span>
          <span className="iniciais" style={{ ['--cat' as string]: corDe(nome(l.membro_id)) }} aria-hidden="true">{iniciais(nome(l.membro_id))}</span>
          <span className="ranking-corpo"><strong>{nome(l.membro_id)}</strong>
            <small>{l.diasSem == null ? 'nunca foi escalado(a)' : l.diasSem === 0 ? 'serviu hoje' : `última vez há ${l.diasSem} ${l.diasSem === 1 ? 'dia' : 'dias'}`}</small>
            <i aria-hidden="true"><b style={{ width: `${(l.vezes / max) * 100}%`, background: corDe(nome(l.membro_id)) }} /></i></span>
          <b>{l.vezes}×</b></li>
      ))}</ol>
      {parado && <p className="aviso-regra"><strong>{nome(parado.membro_id)}</strong> {parado.diasSem == null ? 'ainda não foi escalado(a)' : `não serve há ${parado.diasSem} dias`}. Que tal no próximo?</p>}
      <a className="btn btn-sec" href={linkWhatsApp([`*Participação · ${ctx.vinculo.ministerio.nome}*`, `Últimos ${dias} dias · ${p.eventos} eventos`, '', ...p.linhas.map(l => `• ${nome(l.membro_id)}: ${l.vezes}×`)].join('\n'))} target="_blank" rel="noopener noreferrer">Enviar resumo no WhatsApp</a>
    </>
  )
}
