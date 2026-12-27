import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { baixarArquivo, paraCSV } from '../lib/csv'
import { cliente } from '../lib/dados'
import { dataHoraBR } from '../lib/formato'
import type { Inventario as Inv } from '../lib/tipos'
import { Escanear } from './Escanear'
import { Seletor } from './Seletor'
import { comemorar } from '../lib/efeitos'
import { avisar, confirmar } from '../lib/interacao'

export function Inventarios({ ctx }: { ctx: Contexto }) {
  const [lista, setLista] = useState<Inv[] | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [local, setLocal] = useState('')
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const { data, error } = await cliente().from('inventarios').select('id, nome, local, status, criado_em, concluido_em')
      .eq('ministerio_id', ctx.vinculo.ministerio.id).order('criado_em', { ascending: false }).limit(50)
    if (error) setErro('Não foi possível carregar os inventários.')
    else setLista(data as unknown as Inv[])
  }, [ctx.vinculo.ministerio.id])
  useEffect(() => { void carregar() }, [carregar])

  async function criar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const { data, error } = await cliente().from('inventarios')
      .insert({ ministerio_id: ctx.vinculo.ministerio.id, nome: nome.trim(), local: local || null }).select('id').single()
    if (error) return setErro('Não foi possível iniciar o inventário.')
    setNome(''); setLocal('')
    await carregar()
    setAberto((data as { id: string }).id)
  }

  const atual = lista?.find(i => i.id === aberto)
  if (atual) return <Conferencia ctx={ctx} inv={atual} voltar={() => { setAberto(null); void carregar() }} />
  const locais = [...new Set(ctx.equipamentos.map(e => e.local).filter(Boolean) as string[])].sort()
  return (
    <>
      <h1>Inventário</h1>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {ctx.podeEditar && (
        <form className="card form-grande" onSubmit={criar}>
          <h2>Novo inventário</h2>
          <p className="muted">Passe pelo local lendo o QR de cada equipamento. No fim, o app mostra o que não foi encontrado.</p>
          <div className="grade">
            <label>Nome<input required minLength={2} maxLength={120} placeholder="Fim de ano 2026" value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>Só deste local (opcional)
              <Seletor value={local} onChange={e => setLocal(e.target.value)}><option value="">Todos os locais</option>{locais.map(l => <option key={l}>{l}</option>)}</Seletor>
            </label>
          </div>
          <div className="acoes"><button className="btn">Iniciar</button></div>
        </form>
      )}
      {lista?.length === 0 && <div className="card"><p className="muted">Nenhum inventário feito ainda.</p></div>}
      <ul className="lista">{lista?.map(i => (
        <li key={i.id}><button className="linha" onClick={() => setAberto(i.id)}>
          <span className="linha-corpo"><strong>{i.nome}</strong>
            <span className="muted">{i.local ?? 'Todos os locais'} · {i.status === 'aberto' ? 'em andamento' : `concluído em ${dataHoraBR(i.concluido_em!)}`}</span></span></button></li>))}</ul>
    </>
  )
}

function Conferencia({ ctx, inv, voltar }: { ctx: Contexto; inv: Inv; voltar: () => void }) {
  const [conferidos, setConferidos] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  const [camera, setCamera] = useState(false)
  const aberto = inv.status === 'aberto' && ctx.podeEditar

  const esperados = useMemo(() => ctx.equipamentos.filter(e => e.tipo === 'patrimonio' && e.situacao !== 'baixado' && (!inv.local || e.local === inv.local)), [ctx.equipamentos, inv.local])

  const carregar = useCallback(async () => {
    const { data, error } = await cliente().from('inventario_itens').select('equipamento_id').eq('inventario_id', inv.id).limit(5000)
    if (error) setErro('Não foi possível carregar a conferência.')
    else setConferidos(new Set((data as { equipamento_id: string }[]).map(x => x.equipamento_id)))
  }, [inv.id])
  useEffect(() => { void carregar() }, [carregar])

  const conferir = useCallback(async (equipId: string) => {
    if (conferidos.has(equipId)) return setMsg('Esse equipamento já foi conferido.')
    const { error } = await cliente().from('inventario_itens').insert({ inventario_id: inv.id, equipamento_id: equipId, ministerio_id: ctx.vinculo.ministerio.id })
    if (error) return setErro('Não foi possível registrar a conferência.')
    setErro('')
    setConferidos(s => new Set(s).add(equipId))
  }, [conferidos, inv.id, ctx.vinculo.ministerio.id])

  const lerCodigo = useCallback((codigo: string) => {
    const e = ctx.equipamentos.find(x => x.codigo === codigo)
    if (!e) return setMsg(`${codigo} não está cadastrado.`)
    setMsg(`${e.codigo} · ${e.nome}${esperados.includes(e) ? '' : ' (fora do local deste inventário)'}`)
    void conferir(e.id)
  }, [ctx.equipamentos, esperados, conferir])

  async function concluir() {
    const faltam = esperados.filter(e => !conferidos.has(e.id)).length
    if (!await confirmar(faltam ? `Ainda faltam ${faltam} itens. Concluir mesmo assim? Depois não dá para mudar.` : 'Concluir o inventário?', 'Concluir')) return
    const { error } = await cliente().from('inventarios').update({ status: 'concluido' }).eq('id', inv.id)
    if (error) return setErro('Não foi possível concluir.')
    avisar('Inventário concluído')
    comemorar()
    voltar()
  }

  function exportar() {
    baixarArquivo(`inventario-${inv.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, paraCSV([
      ['Etiqueta', 'Nome', 'Local', 'Situação do inventário'],
      ...esperados.map(e => [e.codigo, e.nome, e.local, conferidos.has(e.id) ? 'Conferido' : 'NÃO ENCONTRADO']),
    ]))
  }

  const faltam = esperados.filter(e => !conferidos.has(e.id))
  const feitos = esperados.filter(e => conferidos.has(e.id))
  const pct = esperados.length ? Math.round((feitos.length / esperados.length) * 100) : 100
  return (
    <>
      <button className="btn btn-sec" onClick={voltar}>← Inventários</button>
      <h1>{inv.nome}</h1>
      <div className="card">
        <p className="muted">{inv.local ?? 'Todos os locais'} · {inv.status === 'aberto' ? 'em andamento' : 'concluído'}</p>
        <div className="progresso" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Itens conferidos"><span style={{ width: `${pct}%` }} /></div>
        <p><strong>{feitos.length}</strong> de <strong>{esperados.length}</strong> conferidos ({pct}%)</p>
        <div className="acoes">
          {aberto && <button className="btn btn-sec" onClick={() => setCamera(c => !c)}>{camera ? 'Fechar câmera' : 'Ler QR com a câmera'}</button>}
          <button className="btn btn-sec" onClick={exportar}>Exportar CSV</button>
          {aberto && <button className="btn" onClick={() => void concluir()}>Concluir inventário</button>}
        </div>
      </div>
      {aberto && camera && <Escanear siglaPadrao={ctx.vinculo.ministerio.sigla} aoLer={lerCodigo} continuo titulo={false} />}
      {msg && <p className="ok" role="status">{msg}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <section className="card" aria-labelledby="h-falta">
        <h2 id="h-falta">Faltam ({faltam.length})</h2>
        {faltam.length === 0 && <p className="muted">Tudo conferido.</p>}
        <ul className="lista">{faltam.map(e => (
          <li key={e.id} className="doc"><div className="linha-corpo"><strong>{e.nome}</strong><span className="muted">{e.codigo ?? 'sem etiqueta'}{e.local ? ` · ${e.local}` : ''}</span></div>
            {aberto && <button className="btn btn-sec" aria-label={`Conferir ${e.nome}`} onClick={() => void conferir(e.id)}>Conferir</button>}</li>))}</ul>
      </section>
      <section className="card" aria-labelledby="h-ok">
        <h2 id="h-ok">Conferidos ({feitos.length})</h2>
        <ul className="lista">{feitos.map(e => <li key={e.id} className="linha-corpo"><strong>✓ {e.nome}</strong><span className="muted">{e.codigo}</span></li>)}</ul>
      </section>
    </>
  )
}
