import { NoTopo } from './NoTopo'
import { confirmarExclusao } from '../lib/interacao'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { BarrasFolha, Folha } from './Folha'
import { Seletor } from './Seletor'
import { CARGO_GERAL } from '../lib/formato'
import { cliente } from '../lib/dados'
import { MINISTERIOS_PADRAO, semRepetir, siglaLivre } from '../lib/ministerios'
import { Icone } from '../lib/icones'
import { corDe } from '../lib/cores'
import { moeda } from '../lib/formato'
import { partesDoValor } from '../lib/totais'
import { somarPorMinisterio, type Soma } from '../lib/visaoGeral'
import type { Vinculo } from '../lib/tipos'

interface Resumo { id: string; itens: number; pessoas: number }
interface Pastor { user_id: string; nome: string; email: string | null }

/** Tela do pastor: todos os ministérios e quem mais é pastor. */
export function Ministerios({ vinculos, abrir, aoMudar, meuNome }: { vinculos: Vinculo[]; abrir: (id: string) => void; aoMudar: () => Promise<void>; meuNome: string }) {
  const [resumo, setResumo] = useState<Resumo[]>([])
  const [somas, setSomas] = useState<Map<string, Soma> | null>(null)
  const [pastores, setPastores] = useState<Pastor[]>([])
  const [eu, setEu] = useState('')
  const [novo, setNovo] = useState(false)
  const [nome, setNome] = useState('')
  const [sigla, setSigla] = useState('')
  const [email, setEmail] = useState('')
  const [caixas, setCaixas] = useState<Map<string, number> | null>(null)
  const [projetos, setProjetos] = useState<string[] | null>(null)
  const [cargoNovo, setCargoNovo] = useState('coordenador')
  /** null = banco ainda sem a atualização dos cargos gerais. */
  const [geral, setGeral] = useState<{ user_id: string; cargo: string; eu: boolean }[] | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  // Em tela larga: cartões com o escolhido ao lado (padrão) ou comparação em lista.
  const largo = window.matchMedia?.('(min-width: 900px)').matches ?? false
  const [visao, setVisao] = useState(() => localStorage.getItem('ministerios-visao') === 'lista' ? 'lista' : 'cartoes')
  const [escolha, setEscolha] = useState('')
  const [lideres, setLideres] = useState<Map<string, string>>(new Map())
  const ids = vinculos.map(v => v.ministerio.id).join(',')
  useEffect(() => {
    let vivo = true
    void (async () => {
      const { data } = await cliente().from('membros').select('ministerio_id, nome').eq('papel', 'admin').eq('ativo', true).in('ministerio_id', ids.split(','))
      const mapa = new Map<string, string>()
      for (const l of Array.isArray(data) ? (data as { ministerio_id: string; nome: string }[]) : []) mapa.set(l.ministerio_id, [mapa.get(l.ministerio_id), l.nome].filter(Boolean).join(', '))
      if (vivo) setLideres(mapa)
    })()
    return () => { vivo = false }
  }, [ids])

  const carregar = useCallback(async () => {
    const [r, p, u] = await Promise.all([
      cliente().rpc('resumo_ministerios'),
      cliente().from('pastores').select('user_id, nome, email').order('criado_em'),
      cliente().auth.getSession(),
    ])
    const g = await cliente().rpc('lideranca_geral')
    setGeral(Array.isArray(g.data) ? (g.data as { user_id: string; cargo: string; eu: boolean }[]) : null)
    setResumo(Array.isArray(r.data) ? (r.data as Resumo[]) : [])
    setPastores(Array.isArray(p.data) ? (p.data as Pastor[]) : [])
    setEu(u.data.session?.user.id ?? '')
    setSomas(await somarPorMinisterio().catch(() => null))
    const [cx, orc] = await Promise.all([
      cliente().rpc('caixa_saldos'),
      cliente().from('orcamentos').select('ministerio_id').in('status', ['rascunho', 'aprovado']).limit(5000),
    ])
    setCaixas(Array.isArray(cx.data) ? new Map((cx.data as { ministerio_id: string; saldo: number }[]).map(x => [x.ministerio_id, Number(x.saldo)])) : null)
    setProjetos(Array.isArray(orc.data) ? (orc.data as { ministerio_id: string }[]).map(x => x.ministerio_id) : null)
  }, [])
  useEffect(() => { void carregar() }, [carregar])

  // O coordenador geral (TI) dá e tira qualquer cargo; o pastor, só o de coordenador geral. O banco confere.
  const cargoDe = (id: string) => CARGO_GERAL[geral?.find(g => g.user_id === id)?.cargo ?? 'pastor']
  const meuCargo = geral ? geral.find(g => g.eu)?.cargo : 'pastor'
  const souTI = meuCargo === 'coordenador'
  const posso = souTI ? Object.entries(CARGO_GERAL) : Object.entries(CARGO_GERAL).filter(([k]) => k === 'coordenador')
  const nomes = vinculos.map(v => v.ministerio.nome)
  const siglas = vinculos.map(v => v.ministerio.sigla)
  const totalGeral = vinculos.reduce((s, v) => s + (somas?.get(v.ministerio.id)?.valor ?? 0), 0)
  const totalCaixa = [...(caixas?.values() ?? [])].reduce((a, b) => a + b, 0)
  const itensGeral = resumo.reduce((s, r) => s + Number(r.itens), 0)
  const paradas = [...(somas?.values() ?? [])].reduce((s, x) => s + x.manutencao, 0)
  const maior = Math.max(1, ...vinculos.map(v => somas?.get(v.ministerio.id)?.valor ?? 0))
  const faltam = semRepetir(MINISTERIOS_PADRAO, nomes)
  const escolher = (n: string) => { setNome(n); setSigla(siglaLivre(n, siglas)) }
  const marcado = vinculos.find(v => v.ministerio.id === escolha) ?? vinculos[0]
  const doMarcado = resumo.find(x => x.id === marcado?.ministerio.id)

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(''); setOcupado(true)
    const { error } = await cliente().rpc('criar_ministerio', { p_nome: nome, p_sigla: sigla, p_nome_membro: meuNome })
    setOcupado(false)
    if (error) return setErro(error.message.includes('duplicate') ? 'Essa sigla já está em uso.' : 'Não foi possível criar o ministério.')
    setNome(''); setSigla(''); setNovo(false)
    await aoMudar(); await carregar()
  }

  async function apagar(v: Vinculo) {
    if (!await confirmarExclusao(`Apagar o ministério ${v.ministerio.nome}? Os membros dele saem da lista. Isso não pode ser desfeito.`, 'Apagar')) return
    setErro('')
    const { error } = await cliente().rpc('apagar_ministerio', { m: v.ministerio.id })
    if (error) return setErro(error.message.includes('ainda tem') ? error.message : 'Não foi possível apagar o ministério.')
    await aoMudar(); await carregar()
  }

  async function mudarPastor(rpc: 'tornar_pastor' | 'remover_pastor', args: Record<string, string>) {
    setErro('')
    const { error } = await cliente().rpc(rpc, args)
    if (error) return setErro(/conta no sistema|ao menos um|próprio cargo|coordenador geral/.test(error.message) ? error.message : 'Não foi possível salvar.')
    setEmail('')
    await carregar()
  }

  return (
    <>
      <div className="no-print mi-tela">
      <div className={largo ? 'titulo-linha mi-titulo' : 'cx-solta'}>
      <h1>Ministérios</h1>
      {largo && <>
        <div className="segmentos mi-visao" role="group" aria-label="Visão">{([['cartoes', 'Cartões'], ['lista', 'Lista']] as const).map(([k, r]) => <button key={k} type="button" aria-pressed={visao === k} onClick={() => { setVisao(k); localStorage.setItem('ministerios-visao', k) }}>{r}</button>)}</div>
        {somas && <button type="button" className="btn btn-sec" onClick={() => window.print()}>Relatório PDF</button>}
      </>}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {!largo && <>
      {somas && <section className="panorama saldo-caixa" aria-label="Patrimônio da igreja">
        <p>Patrimônio de todos os ministérios</p>
        <div className="panorama-valor"><strong className="valor">{partesDoValor(moeda(totalGeral))[0]}<span>{partesDoValor(moeda(totalGeral))[1]}</span></strong></div>
        <p>{itensGeral} {itensGeral === 1 ? 'item' : 'itens'}{paradas > 0 && <b className="tom-aviso"> · {paradas} em manutenção</b>}</p>
      </section>}
      {(caixas || projetos) && <div className="caixa-mes">
        {caixas && <div><small>Em caixa (todos)</small><b className="caixa-mais">{moeda([...caixas.values()].reduce((s, v) => s + v, 0))}</b></div>}
        {projetos && <div><small>Projetos abertos</small><b>{projetos.length}</b></div>}
      </div>}
      </>}
      <div className="acoes no-print">
        {!novo && <NoTopo><button className="btn" onClick={() => setNovo(true)}>+ Novo ministério</button></NoTopo>}
        {!largo && somas && <button className="btn btn-sec" onClick={() => window.print()}>Relatório geral (PDF)</button>}
      </div>
      {!largo ? (
      <ul className="ministerios">{vinculos.map(v => {
        const r = resumo.find(x => x.id === v.ministerio.id)
        const valor = somas?.get(v.ministerio.id)?.valor ?? 0
        return (
          <li key={v.ministerio.id} style={{ ['--cat' as string]: corDe(v.ministerio.nome) }}>
            <button className="ministerio" onClick={() => abrir(v.ministerio.id)}>
              <span className="ministerio-topo"><i aria-hidden="true">{v.ministerio.nome.slice(0, 2)}</i><strong>{v.ministerio.nome}</strong><Icone nome="abrir" tamanho={18} /></span>
              <span className="ministerio-numeros">
                <span><b>{r?.pessoas ?? '—'}</b><small>{Number(r?.pessoas) === 1 ? 'membro' : 'membros'}</small></span>
                <span><b>{r?.itens ?? '—'}</b><small>{Number(r?.itens) === 1 ? 'item' : 'itens'}</small></span>
                {caixas && <span><b>{moeda(caixas.get(v.ministerio.id) ?? 0)}</b><small>em caixa</small></span>}
              </span>
              {somas && <span className="ministerio-valor"><small>Patrimônio</small><b className="valor">{moeda(valor)}</b><i aria-hidden="true"><b style={{ width: `${Math.round((valor / maior) * 100)}%` }} /></i></span>}
            </button>
            {r && Number(r.itens) === 0 && vinculos.length > 1 && <button className="apagar" aria-label={`Apagar ${v.ministerio.nome}`} onClick={() => void apagar(v)}>Apagar</button>}
          </li>
        )
      })}</ul>
      ) : <>
        <div className="mi-numeros">
          <div className="card mi-total"><small>Patrimônio da igreja</small><b className="valor">{somas ? moeda(totalGeral) : '—'}</b></div>
          <div className="card"><small>Em caixa (todos)</small><b className="valor">{caixas ? moeda(totalCaixa) : '—'}</b></div>
          <div className="card"><small>Itens</small><b>{itensGeral}</b>{paradas > 0 && <em>{paradas} em manutenção</em>}</div>
          <div className="card"><small>Projetos abertos</small><b>{projetos ? projetos.length : '—'}</b></div>
        </div>
        {visao === 'lista' ? (
          <div className="card mi-tabela"><table>
            <thead><tr><th>Ministério</th><th className="n">Membros</th><th className="n">Itens</th><th className="n">Em caixa</th><th>Patrimônio</th></tr></thead>
            <tbody>{vinculos.map(v => {
              const r = resumo.find(x => x.id === v.ministerio.id)
              const valor = somas?.get(v.ministerio.id)?.valor ?? 0
              return <tr key={v.ministerio.id} style={{ ['--cat' as string]: corDe(v.ministerio.nome) }} onClick={() => abrir(v.ministerio.id)}>
                <td><button type="button" className="mi-nome" onClick={ev => { ev.stopPropagation(); abrir(v.ministerio.id) }}><i aria-hidden="true">{v.ministerio.nome.slice(0, 2)}</i><strong>{v.ministerio.nome}</strong></button></td>
                <td className="n">{r?.pessoas ?? '—'}</td><td className="n">{r?.itens ?? '—'}</td>
                <td className="n">{caixas ? moeda(caixas.get(v.ministerio.id) ?? 0) : '—'}</td>
                <td className="mi-barra"><b className="valor">{moeda(valor)}</b><i aria-hidden="true"><b style={{ width: `${Math.round((valor / maior) * 100)}%` }} /></i></td>
              </tr>
            })}</tbody>
          </table></div>
        ) : (
          <div className={vinculos.length <= 2 ? 'mi-grade poucos' : 'mi-grade'}>
            {vinculos.length > 1 && <ul className="mi-cartoes">{vinculos.map(v => {
              const r = resumo.find(x => x.id === v.ministerio.id)
              return <li key={v.ministerio.id} style={{ ['--cat' as string]: corDe(v.ministerio.nome) }}>
                <button type="button" className="card" aria-pressed={marcado?.ministerio.id === v.ministerio.id} onClick={() => setEscolha(v.ministerio.id)}>
                  <i aria-hidden="true">{v.ministerio.nome.slice(0, 2)}</i>
                  <span><strong>{v.ministerio.nome}</strong><small>{r?.pessoas ?? '—'} {Number(r?.pessoas) === 1 ? 'membro' : 'membros'} · {r?.itens ?? '—'} {Number(r?.itens) === 1 ? 'item' : 'itens'}</small></span>
                </button>
              </li>
            })}</ul>}
            {marcado && <aside className="painel-proximo mi-painel" aria-label={`Ministério ${marcado.ministerio.nome}`} style={{ ['--cat' as string]: corDe(marcado.ministerio.nome) }}>
              <header><i aria-hidden="true">{marcado.ministerio.nome.slice(0, 2)}</i><h2>{marcado.ministerio.nome}</h2></header>
              <dl>
                <div><dt>Líder</dt><dd>{lideres.get(marcado.ministerio.id) ?? 'Sem líder'}</dd></div>
                <div><dt>Membros</dt><dd>{doMarcado?.pessoas ?? '—'}</dd></div>
                <div><dt>Itens</dt><dd>{doMarcado?.itens ?? '—'}</dd></div>
                <div><dt>Em caixa</dt><dd>{caixas ? moeda(caixas.get(marcado.ministerio.id) ?? 0) : '—'}</dd></div>
                <div><dt>Patrimônio</dt><dd>{somas ? moeda(somas.get(marcado.ministerio.id)?.valor ?? 0) : '—'}</dd></div>
                <div><dt>Em manutenção</dt><dd>{somas?.get(marcado.ministerio.id)?.manutencao ?? 0}</dd></div>
              </dl>
              <div className="ag-acoes">
                <button type="button" className="principal" onClick={() => abrir(marcado.ministerio.id)}>Abrir ministério</button>
                {doMarcado && Number(doMarcado.itens) === 0 && vinculos.length > 1 && <button type="button" onClick={() => void apagar(marcado)}>Apagar ministério</button>}
              </div>
            </aside>}
          </div>
        )}
      </>}
      {novo && (
        <form className="card form-grande" onSubmit={criar}>
          <h2>Novo ministério</h2>
          {faltam.length > 0 && <div className="sugestoes">{faltam.map(n => <button type="button" key={n} className="chip" onClick={() => escolher(n)}>{n}</button>)}</div>}
          <label>Nome<input required minLength={2} maxLength={80} value={nome} onChange={e => { setNome(e.target.value); setSigla(siglaLivre(e.target.value, siglas)) }} /></label>
          <label>Sigla das etiquetas (2 a 4 letras)<input required pattern="[A-Za-z]{2,4}" value={sigla} onChange={e => setSigla(e.target.value.toUpperCase())} /></label>
          <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Criando…' : 'Criar'}</button>
            <button type="button" className="btn btn-sec" onClick={() => setNovo(false)}>Cancelar</button></div>
        </form>
      )}
      <h2 className="secao-titulo">Liderança geral</h2>
      <ul className="lista mi-lideres">{pastores.map(p => (
        <li key={p.user_id} className="card membro">
          <div className="linha-corpo"><strong>{p.nome}{p.user_id === eu ? ' (você)' : ''}</strong><span className="muted">{cargoDe(p.user_id)} · {p.email}</span></div>
          {(souTI || (meuCargo === 'pastor' && cargoDe(p.user_id) !== CARGO_GERAL.pastor)) && pastores.length > 1 && p.user_id !== eu && <div className="acoes"><button className="btn btn-sec" onClick={async () => { if (await confirmarExclusao(`Tirar o cargo de ${cargoDe(p.user_id)} de ${p.nome}?`, 'Remover')) await mudarPastor('remover_pastor', { p_user: p.user_id }) }}>Remover</button></div>}
        </li>
      ))}</ul>
      {meuCargo && <details className="card dar-cargo"><summary>Dar um cargo geral a alguém</summary><form className="form-grande" onSubmit={e => { e.preventDefault(); void mudarPastor('tornar_pastor', geral ? { p_email: email, p_cargo: souTI ? cargoNovo : 'coordenador' } : { p_email: email }) }}>
        <label>E-mail de quem já tem conta<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        {geral && <label>Cargo<Seletor value={souTI ? cargoNovo : 'coordenador'} onChange={e => setCargoNovo(e.target.value)}>
          {posso.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Seletor></label>}
        <button className="btn btn-sec">Dar o cargo</button>
      </form></details>}
      </div>
      <Folha sub="Todos os ministérios" titulo="Relatório geral" assina="Tesouraria"
        numeros={[['Patrimônio total', moeda(totalGeral)], ['Itens', itensGeral], ['Em caixa', caixas ? moeda(totalCaixa) : '—'], ['Projetos abertos', projetos ? projetos.length : '—']]}>
        <section>
          <h2>Ministérios</h2>
          <table>
            <thead><tr><th>Ministério</th><th className="n">Membros</th><th className="n">Itens</th><th className="n">Projetos</th><th className="n">Em caixa</th><th className="n">Patrimônio</th></tr></thead>
            <tbody>{vinculos.map(v => {
              const r = resumo.find(x => x.id === v.ministerio.id)
              return <tr key={v.ministerio.id}><td>{v.ministerio.nome}</td><td className="n">{r?.pessoas ?? '—'}</td><td className="n">{r?.itens ?? '—'}</td>
                <td className="n">{projetos ? projetos.filter(x => x === v.ministerio.id).length : '—'}</td>
                <td className="n">{caixas ? moeda(caixas.get(v.ministerio.id) ?? 0) : '—'}</td><td className="n">{moeda(somas?.get(v.ministerio.id)?.valor ?? 0)}</td></tr>
            })}
              {/* Membros fica sem total: a mesma pessoa pode estar em mais de um ministério. */}
              <tr className="soma"><th>Total</th><th /><th className="n">{itensGeral}</th><th className="n">{projetos ? projetos.length : '—'}</th>
                <th className="n">{caixas ? moeda(totalCaixa) : '—'}</th><th className="n">{moeda(totalGeral)}</th></tr></tbody>
          </table>
        </section>
        {somas && <section>
          <h2>Patrimônio por ministério</h2>
          <BarrasFolha linhas={vinculos.map(v => ({ id: v.ministerio.id, nome: v.ministerio.nome, peso: somas.get(v.ministerio.id)?.valor ?? 0, texto: moeda(somas.get(v.ministerio.id)?.valor ?? 0) }))} />
        </section>}
      </Folha>
    </>
  )
}
