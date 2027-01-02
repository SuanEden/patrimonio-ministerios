import { NoTopo } from './NoTopo'
import { totais as totais_orc, type ItemOrcamento } from '../lib/orcamento'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { CATEGORIAS_GASTO, comSinal, entrou, gastosPorCategoria, nomeMes, porDia, resumoWhatsApp, totais, type Lancamento } from '../lib/caixa'
import type { Contexto } from '../lib/contexto'
import { corDe } from '../lib/cores'
import { cliente, urlAssinada, validarDocumento } from '../lib/dados'
import { dataBR, lerValor, moeda } from '../lib/formato'
import { Icone } from '../lib/icones'
import { comprimirFoto } from '../lib/imagem'
import { avisar, confirmar } from '../lib/interacao'
import { linkWhatsApp } from '../lib/orcamento'
import { Anel } from './Anel'
import { Extrato, Grafico, PainelLancamento } from './CaixaLargo'
import { CampoData } from './Data'
import { Seletor } from './Seletor'

type Tela = { t: 'lista' } | { t: 'novo'; tipo: 'entrada' | 'gasto' } | { t: 'repasse' } | { t: 'ver'; id: string } | { t: 'resumo' }
interface Saldo { ministerio_id: string; nome: string; saldo: number }

const hoje = () => new Date().toLocaleDateString('en-CA')
const sinal = (v: number) => `${v < 0 ? '−' : '+'} ${moeda(Math.abs(v))}`

export function Caixa({ ctx: base, verOrcamentos }: { ctx: Contexto; verOrcamentos: () => void }) {
  // O tesoureiro geral escolhe o caixa de qualquer ministério.
  const souGeral = base.tesoureiros.some(t => t.geral && t.eu)
  const [alvo, setAlvo] = useState(base.vinculo.ministerio)
  const m = souGeral ? alvo : base.vinculo.ministerio
  const ctx: Contexto = { ...base, vinculo: { ...base.vinculo, ministerio: m } }
  const [lista, setLista] = useState<Lancamento[] | null>(null)
  const [saldos, setSaldos] = useState<Saldo[]>([])
  const [tela, setTela] = useState<Tela>({ t: 'lista' })
  const [mes, setMes] = useState(hoje().slice(0, 7))
  const [erro, setErro] = useState('')
  // Em tela larga: painel com gráfico (padrão) ou extrato com o lançamento ao lado.
  const largo = window.matchMedia?.('(min-width: 900px)').matches ?? false
  const [visao, setVisao] = useState(() => localStorage.getItem('caixa-visao') === 'extrato' ? 'extrato' : 'painel')
  const [escolha, setEscolha] = useState('')

  const carregar = useCallback(async () => {
    const [l, s] = await Promise.all([
      cliente().from('caixa_lancamentos').select('id, tipo, valor_centavos, descricao, categoria, data, comprovante, estorno_de, autor, criado_em')
        .eq('ministerio_id', m.id).order('data', { ascending: false }).limit(1000),
      cliente().rpc('caixa_saldos'),
    ])
    if (l.error || s.error) return setErro('Não foi possível carregar o caixa. Se é a primeira vez, falta rodar a atualização do caixa no Supabase.')
    setErro(''); setLista(l.data as Lancamento[]); setSaldos((s.data as Saldo[]).map(x => ({ ...x, saldo: Number(x.saldo) })))
  }, [m.id])
  useEffect(() => { void carregar() }, [carregar])

  // Quanto ainda falta comprar nos orçamentos abertos deste ministério.
  const [aComprar, setAComprar] = useState<{ valor: number; projetos: number } | null>(null)
  useEffect(() => {
    let vivo = true
    void (async () => {
      const [o, i] = await Promise.all([
        cliente().from('orcamentos').select('id, status').eq('ministerio_id', m.id),
        cliente().from('orcamento_itens').select('orcamento_id, origem, comprado, quantidade, valor_unit_centavos').eq('ministerio_id', m.id),
      ])
      if (!vivo || !Array.isArray(o.data) || !Array.isArray(i.data)) return
      const abertos = new Set((o.data as { id: string; status: string }[]).filter(x => x.status === 'rascunho' || x.status === 'aprovado').map(x => x.id))
      const itens = (i.data as ItemOrcamento[]).filter(x => abertos.has(x.orcamento_id))
      setAComprar({ valor: totais_orc(itens).faltaComprar, projetos: new Set(itens.filter(x => !x.comprado && x.origem !== 'estoque').map(x => x.orcamento_id)).size })
    })().catch(() => undefined)
    return () => { vivo = false }
  }, [m.id])

  const ir = (t: Tela) => { setTela(t); window.scrollTo(0, 0) }
  const voltar = <button className="btn btn-sec" onClick={() => ir({ t: 'lista' })}>← Caixa</button>
  const pronto = async (aviso: string) => { avisar(aviso); await carregar(); ir({ t: 'lista' }) }

  if (!lista) return <><h1>Caixa</h1>{erro ? <p className="erro" role="alert">{erro}</p> : <p className="muted" role="status">Carregando…</p>}</>

  const saldo = saldos.find(s => s.ministerio_id === m.id)?.saldo ?? 0
  if (tela.t === 'novo') return <Novo ctx={ctx} tipo={tela.tipo} voltar={voltar} salvo={pronto} />
  if (tela.t === 'repasse') return <Repasse ctx={ctx} saldo={saldo} voltar={voltar} salvo={pronto} />
  if (tela.t === 'resumo') return <Resumo ctx={ctx} lista={lista} saldo={saldo} mes={mes} voltar={voltar} />
  const vendo = tela.t === 'ver' ? lista.find(l => l.id === tela.id) : undefined
  if (vendo) return <Ver l={vendo} desfeito={lista.some(x => x.estorno_de === vendo.id)} voltar={voltar} salvo={pronto} />

  const meses = [...new Set([hoje().slice(0, 7), ...lista.map(l => l.data.slice(0, 7))])].sort().reverse()
  const doMes = lista.filter(l => l.data.startsWith(mes))
  const t = totais(doMes)
  const [inteiro, centavos] = moeda(saldo).split(',')
  const total = saldos.reduce((s, x) => s + x.saldo, 0)
  const maior = Math.max(1, ...saldos.map(s => s.saldo))

  const ordenados = porDia(doMes).flatMap(d => d.itens)
  const marcado = ordenados.find(l => l.id === escolha) ?? ordenados[0]
  const desfeito = (id: string) => lista.some(x => x.estorno_de === id)
  const falta = aComprar?.valor ?? 0

  return (
    <>
      {!largo && <h1>Caixa</h1>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {souGeral && saldos.length > 1 && <label className="caixa-filtro"><span>Caixa de</span><Seletor value={m.id} onChange={e => { const x = saldos.find(s => s.ministerio_id === e.target.value)!; setLista(null); setAlvo({ ...base.vinculo.ministerio, id: x.ministerio_id, nome: x.nome }) }}>
        {saldos.map(s => <option key={s.ministerio_id} value={s.ministerio_id}>{s.nome}</option>)}
      </Seletor></label>}
      {!largo && <section className="panorama saldo-caixa" aria-label="Saldo">
        <p>Em caixa · {m.nome}</p>
        <div className="panorama-valor"><strong className="valor">{inteiro}<span>,{centavos}</span></strong></div>
        <div className="caixa-mes">
          <div><small>Entrou no mês</small><b className="caixa-mais">+ {moeda(t.entrou)}</b></div>
          <div><small>Saiu no mês</small><b className="caixa-menos">− {moeda(t.saiu)}</b></div>
        </div>
      </section>}
      {!largo && aComprar && aComprar.valor > 0 && <button className={saldo >= aComprar.valor ? 'falta-comprar da' : 'falta-comprar'} onClick={verOrcamentos}>
        <span><small>Falta comprar em {aComprar.projetos === 1 ? '1 orçamento' : `${aComprar.projetos} orçamentos`}</small><b className="valor">{moeda(aComprar.valor)}</b></span>
        <em>{saldo >= aComprar.valor ? 'O saldo dá' : `Faltam ${moeda(aComprar.valor - saldo)}`} ›</em>
      </button>}
      <div className={largo ? 'cx-barra' : 'cx-solta'}>
      {largo && <h1>Caixa</h1>}
      <div className="caixa-botoes">
        <NoTopo><button className="btn" onClick={() => ir({ t: 'novo', tipo: 'entrada' })}>Entrada</button>
        <button className="btn" onClick={() => ir({ t: 'novo', tipo: 'gasto' })}>Gasto</button></NoTopo>
        <button className="btn btn-sec" onClick={() => ir({ t: 'repasse' })}>Repassar</button>
        <button className="btn btn-sec" onClick={() => ir({ t: 'resumo' })}>Resumo</button>
      </div>
      <label className="caixa-filtro"><span>Mês</span><Seletor value={mes} onChange={e => setMes(e.target.value)}>{meses.map(x => <option key={x} value={x}>{nomeMes(x)}</option>)}</Seletor></label>
      {largo && <div className="segmentos cx-visao" role="group" aria-label="Visão">{([['painel', 'Painel'], ['extrato', 'Extrato']] as const).map(([k, r]) => <button key={k} type="button" aria-pressed={visao === k} onClick={() => { setVisao(k); localStorage.setItem('caixa-visao', k) }}>{r}</button>)}</div>}
      </div>
      {largo && <>
        <div className="cx-numeros">
          <div className="card cx-saldo"><small>Em caixa · {m.nome}</small><b className="valor">{moeda(saldo)}</b></div>
          <div className="card"><small>Entrou no mês</small><b className="valor">{moeda(t.entrou)}</b></div>
          <div className="card"><small>Saiu no mês</small><b className="valor">{moeda(t.saiu)}</b></div>
          <button type="button" className="card" onClick={verOrcamentos}><small>Falta comprar</small><b className="valor">{moeda(falta)}</b>{falta > 0 && <em>{saldo >= falta ? 'o saldo dá' : `faltam ${moeda(falta - saldo)}`}</em>}</button>
        </div>
        {visao === 'painel'
          ? <div className="cx-grade"><Grafico lista={lista} ate={mes} /><Extrato itens={ordenados} escolher={id => ir({ t: 'ver', id })} desfeito={desfeito} /></div>
          : <div className={marcado ? 'cx-grade com-painel' : 'cx-grade'}><Extrato itens={ordenados} escolhido={marcado?.id ?? ''} escolher={setEscolha} desfeito={desfeito} />{marcado && <PainelLancamento l={marcado} abrir={() => ir({ t: 'ver', id: marcado.id })} />}</div>}
      </>}
      {!largo && doMes.length === 0 && <div className="card"><p className="muted">Nenhum lançamento neste mês.</p></div>}
      {!largo && porDia(doMes).map(d => (
        <section key={d.data}>
          <div className="caixa-dia"><span>{d.data === hoje() ? 'Hoje' : dataBR(d.data)}</span><span>{sinal(d.total)}</span></div>
          <ul className="lista">{d.itens.map(l => (
            <li key={l.id}><button className="linha" onClick={() => ir({ t: 'ver', id: l.id })}>
              <span className="linha-corpo"><strong>{l.descricao}</strong><span className="muted">{[l.categoria ?? (entrou(l) ? 'Entrada' : 'Saída'), l.comprovante && 'com comprovante', lista.some(x => x.estorno_de === l.id) && 'desfeito'].filter(Boolean).join(' · ')}</span></span>
              <span className={`linha-fim valor ${entrou(l) ? 'caixa-mais' : ''}`}>{sinal(comSinal(l))}</span>
            </button></li>
          ))}</ul>
        </section>
      ))}
      {saldos.length > 1 && <section className="card comparar" aria-label="Todos os caixas">
        <h2>{ctx.vinculo.pastor ? 'Todos os caixas' : 'Caixas que você cuida'} · {moeda(total)}</h2>
        <ul>{[...saldos].sort((a, b) => b.saldo - a.saldo).map(s => (
          <li key={s.ministerio_id}><span>{s.nome}</span>
            <i aria-hidden="true"><b style={{ width: `${Math.max(0, Math.round((s.saldo / maior) * 100))}%`, background: corDe(s.nome) }} /></i>
            <strong className="valor">{moeda(s.saldo)}</strong></li>
        ))}</ul>
      </section>}
    </>
  )
}

function Novo({ ctx, tipo, voltar, salvo }: { ctx: Contexto; tipo: 'entrada' | 'gasto'; voltar: ReactNode; salvo: (aviso: string) => Promise<void> }) {
  const [valor, setValor] = useState('')
  const [descricao, setDescricao] = useState('')
  const [categoria, setCategoria] = useState(CATEGORIAS_GASTO[0])
  const [data, setData] = useState(hoje())
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const gasto = tipo === 'gasto'
  const mid = ctx.vinculo.ministerio.id

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const centavos = lerValor(valor)
    if (!centavos || Number.isNaN(centavos)) return setErro('Informe o valor, como 89,90.')
    if (gasto && !arquivo) return setErro('Anexe a foto ou o PDF do comprovante.')
    setErro(''); setOcupado(true)
    try {
      let comprovante: string | null = null
      if (arquivo) {
        const pdf = arquivo.type === 'application/pdf'
        const conteudo = pdf ? arquivo : await comprimirFoto(arquivo)
        const invalido = pdf ? validarDocumento(arquivo) : null
        if (invalido) throw new Error(invalido)
        comprovante = `${mid}/caixa/${crypto.randomUUID()}.${pdf ? 'pdf' : 'jpg'}`
        const up = await cliente().storage.from('documentos').upload(comprovante, conteudo, { contentType: pdf ? 'application/pdf' : 'image/jpeg' })
        if (up.error) throw new Error('Não foi possível enviar o comprovante.')
      }
      const { error } = await cliente().from('caixa_lancamentos').insert({
        ministerio_id: mid, tipo, valor_centavos: centavos, descricao: descricao.trim(), categoria: gasto ? categoria : null, data: data || hoje(), comprovante,
      })
      if (error) throw new Error('Não foi possível salvar.')
      await salvo(gasto ? 'Gasto registrado' : 'Entrada registrada')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setOcupado(false)
    }
  }

  return (
    <>
      {voltar}
      <h1>{gasto ? 'Novo gasto' : 'Nova entrada'}</h1>
      <form className="card form-grande" onSubmit={salvar}>
        <label>Valor (R$)<input className="caixa-valor" inputMode="decimal" required autoFocus placeholder="0,00" value={valor} onChange={e => setValor(e.target.value)} /></label>
        <label>O que foi<input required maxLength={200} value={descricao} onChange={e => setDescricao(e.target.value)} placeholder={gasto ? 'Cabos HDMI' : 'Oferta do mês'} /></label>
        {gasto && <div><span className="caixa-rotulo">Categoria</span><div className="chips" role="group" aria-label="Categoria">{CATEGORIAS_GASTO.map(c => <button type="button" key={c} className="chip" aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c}</button>)}</div></div>}
        <label>Data<CampoData value={data} onChange={e => setData(e.target.value)} /></label>
        <label>Comprovante {gasto ? '(obrigatório)' : '(se tiver)'}<input type="file" accept="image/*,application/pdf" onChange={e => setArquivo(e.target.files?.[0] ?? null)} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : gasto ? 'Salvar gasto' : 'Salvar entrada'}</button>
      </form>
    </>
  )
}

function Repasse({ ctx, saldo, voltar, salvo }: { ctx: Contexto; saldo: number; voltar: ReactNode; salvo: (aviso: string) => Promise<void> }) {
  const [destinos, setDestinos] = useState<{ id: string; nome: string }[]>([])
  const [destino, setDestino] = useState('')
  const [valor, setValor] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const m = ctx.vinculo.ministerio

  useEffect(() => { void cliente().rpc('caixa_destinos', { origem: m.id }).then(r => setDestinos(Array.isArray(r.data) ? (r.data as { id: string; nome: string }[]) : [])) }, [m.id])

  async function repassar(ev: FormEvent) {
    ev.preventDefault()
    const centavos = lerValor(valor)
    if (!destino) return setErro('Escolha o ministério.')
    if (!centavos || Number.isNaN(centavos)) return setErro('Informe o valor, como 150,00.')
    if (centavos > saldo) return setErro(`O caixa só tem ${moeda(saldo)}.`)
    const nome = destinos.find(d => d.id === destino)?.nome
    if (!await confirmar(`Repassar ${moeda(centavos)} de ${m.nome} para ${nome}?`, 'Repassar', false)) return
    setOcupado(true)
    const { error } = await cliente().rpc('caixa_repassar', { origem: m.id, destino, valor: centavos, motivo })
    setOcupado(false)
    if (error) return setErro(/não tem esse valor|Só o líder/.test(error.message) ? error.message : 'Não foi possível repassar.')
    await salvo('Repasse feito')
  }

  return (
    <>
      {voltar}
      <h1>Repassar</h1>
      <form className="card form-grande" onSubmit={repassar}>
        <p className="muted">De {m.nome} · em caixa {moeda(saldo)}</p>
        <div><span className="caixa-rotulo">Para</span><div className="chips" role="group" aria-label="Para qual ministério">{destinos.map(d => <button type="button" key={d.id} className="chip" aria-pressed={destino === d.id} onClick={() => setDestino(d.id)}>{d.nome}</button>)}</div></div>
        {destinos.length === 0 && <p className="muted">Não há outro ministério.</p>}
        <label>Valor (R$)<input className="caixa-valor" inputMode="decimal" required placeholder="0,00" value={valor} onChange={e => setValor(e.target.value)} /></label>
        <label>Motivo<input maxLength={120} value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
        <p className="muted">O repasse aparece nos dois caixas: saída aqui, entrada no outro.</p>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn" disabled={ocupado}>{ocupado ? 'Repassando…' : 'Confirmar repasse'}</button>
      </form>
    </>
  )
}

function Ver({ l, desfeito, voltar, salvo }: { l: Lancamento; desfeito: boolean; voltar: ReactNode; salvo: (aviso: string) => Promise<void> }) {
  const [url, setUrl] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => { if (l.comprovante) void urlAssinada('documentos', l.comprovante).then(setUrl) }, [l.comprovante])
  const podeDesfazer = !desfeito && !l.estorno_de && l.tipo !== 'repasse_entrada'

  async function desfazer() {
    if (!await confirmar(`Fazer um acerto que desfaz "${l.descricao}"?`, 'Desfazer', true)) return
    const { error } = await cliente().rpc('caixa_acertar', { p: l.id })
    if (error) return setErro(/já foi desfeito|Quem repassou|não se desfaz/.test(error.message) ? error.message : 'Não foi possível desfazer.')
    await salvo('Acerto registrado')
  }

  return (
    <>
      {voltar}
      <h1 className="valor">{sinal(comSinal(l))}</h1>
      <p className="muted">{l.descricao}</p>
      <div className="card">
        <dl className="caixa-dados">
          <div><dt>Data</dt><dd>{dataBR(l.data)}</dd></div>
          {l.categoria && <div><dt>Categoria</dt><dd>{l.categoria}</dd></div>}
          <div><dt>Registrado por</dt><dd>{l.autor ?? '—'}</dd></div>
          {l.comprovante && <div><dt>Comprovante</dt><dd>{url ? <a href={url} target="_blank" rel="noopener noreferrer">Abrir</a> : 'Carregando…'}</dd></div>}
        </dl>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <p className="muted caixa-nota"><Icone nome="cadeado" tamanho={16} /> Lançamento não se apaga.{desfeito ? ' Este já foi desfeito por um acerto.' : l.tipo === 'repasse_entrada' && !l.estorno_de ? ' Quem repassou é que pode desfazer.' : ''}</p>
      {podeDesfazer && <button className="btn btn-sec" onClick={() => void desfazer()}>Desfazer com um acerto</button>}
    </>
  )
}

function Resumo({ ctx, lista, saldo, mes, voltar }: { ctx: Contexto; lista: Lancamento[]; saldo: number; mes: string; voltar: ReactNode }) {
  const [por, setPor] = useState<'mes' | 'ano'>('mes')
  const prefixo = por === 'mes' ? mes : mes.slice(0, 4)
  const periodo = por === 'mes' ? nomeMes(mes) : `Ano de ${prefixo}`
  const doPeriodo = lista.filter(l => l.data.startsWith(prefixo))
  const categorias = gastosPorCategoria(doPeriodo)
  const t = totais(doPeriodo)

  return (
    <>
      {voltar}
      <h1>Resumo</h1>
      <div className="chips" role="group" aria-label="Período">{([['mes', 'Mês'], ['ano', 'Ano']] as const).map(([k, r]) => <button key={k} className="chip" aria-pressed={por === k} onClick={() => setPor(k)}>{r}</button>)}</div>
      <p className="muted">{periodo} · entrou {moeda(t.entrou)}</p>
      <div className="caixa-anel"><Anel fatias={categorias.map(c => ({ cor: corDe(c.nome), peso: c.total }))} numero={moeda(t.saiu)} legenda="saiu" /></div>
      <ul className="lista">{categorias.map(c => (
        <li key={c.nome} className="card caixa-categoria"><i style={{ background: corDe(c.nome) }} aria-hidden="true" />
          <span className="linha-corpo"><strong>{c.nome}</strong><span className="muted">{Math.round((c.total / t.saiu) * 100)}%</span></span><b className="valor">{moeda(c.total)}</b></li>
      ))}</ul>
      <a className="btn btn-sec" href={linkWhatsApp(resumoWhatsApp(ctx.vinculo.ministerio.nome, periodo, saldo, doPeriodo))} target="_blank" rel="noopener noreferrer">Enviar resumo no WhatsApp</a>
    </>
  )
}
