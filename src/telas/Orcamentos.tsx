import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { LigarCompra } from './LigarCompra'
import { carregarDocumentosOrcamento, cliente, enviarDocumento, excluirDocumento, urlAssinada } from '../lib/dados'
import { CATEGORIA_DOC, centavosParaTexto, dataBR, lerValor, moeda, tamanhoLegivel } from '../lib/formato'
import {
  emGrupos, linkWhatsApp, partes, type VerPor, ORIGEM, PRIORIDADE, STATUS_ORCAMENTO, subtotal, textoWhatsApp, totais,
  type ItemOrcamento, type Orcamento,
} from '../lib/orcamento'
import type { Documento } from '../lib/tipos'
import { Seletor } from './Seletor'
import { Grafico } from './Anel'
import { Assinaturas, Capa } from './Capa'
import { avisar, confirmar } from '../lib/interacao'
import { CampoData } from './Data'

/** Cores bem diferentes entre si: o gráfico mostra no máximo sete partes. */
const CORES_PARTES = ['#6c6cf5', '#2dd4bf', '#fb923c', '#ec4899', '#38bdf8', '#d6a77a', '#94a3b8']
const COLUNAS_ITEM = 'id, orcamento_id, origem, equipamento_id, descricao, quantidade, valor_unit_centavos, prioridade, link, comprado, grupo, ordem'
const COLUNAS_DETALHE = ', link_similar, observacao, motivo'
const COLUNAS_ORC = 'id, nome, data_projeto, responsavel_id, status, observacoes'

export function Orcamentos({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const [orcs, setOrcs] = useState<Orcamento[] | null>(null)
  const [itens, setItens] = useState<ItemOrcamento[]>([])
  const [aberto, setAberto] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [data, setData] = useState('')
  const [erro, setErro] = useState('')
  const m = ctx.vinculo.ministerio.id

  const carregar = useCallback(async () => {
    const c = cliente()
    const orcamentos = (cols: string) => c.from('orcamentos').select(cols).eq('ministerio_id', m).order('criado_em', { ascending: false }).limit(200)
    const itensCom = (cols: string) => c.from('orcamento_itens').select(cols).eq('ministerio_id', m).limit(5000)
    const [comJust, comDetalhe] = await Promise.all([orcamentos(`${COLUNAS_ORC}, justificativa`), itensCom(COLUNAS_ITEM + COLUNAS_DETALHE)])
    // Banco ainda sem as colunas novas: carrega sem elas.
    let o: { data: unknown; error: unknown } = comJust
    if (o.error) o = await orcamentos(COLUNAS_ORC)
    let i: { data: unknown; error: unknown } = comDetalhe
    if (i.error) i = await itensCom(COLUNAS_ITEM)
    if (i.error) i = await c.from('orcamento_itens').select(COLUNAS_ITEM.replace(', grupo', '')).eq('ministerio_id', m).limit(5000)
    if (o.error || i.error) return setErro('Não foi possível carregar os orçamentos.')
    setOrcs(o.data as unknown as Orcamento[]); setItens(i.data as unknown as ItemOrcamento[]); setErro('')
  }, [m])
  useEffect(() => { void carregar() }, [carregar])

  const [novo, setNovo] = useState(false)
  async function criar(ev: FormEvent) {
    ev.preventDefault()
    const { data: novo, error } = await cliente().from('orcamentos')
      .insert({ ministerio_id: m, nome: nome.trim(), data_projeto: data || null, responsavel_id: ctx.vinculo.membroId || null }).select('id').single()
    if (error) return setErro('Não foi possível criar o orçamento.')
    setNome(''); setData('')
    await carregar()
    setAberto((novo as { id: string }).id)
  }

  const atual = orcs?.find(o => o.id === aberto)
  if (atual) return <Detalhe ctx={ctx} abrir={abrir} o={atual} itens={itens.filter(i => i.orcamento_id === atual.id)} recarregar={carregar} voltar={() => setAberto(null)} />
  return (
    <>
      <h1>Orçamentos</h1>
      {ctx.podeOrcar && !novo && <button className="btn novo-orcamento" onClick={() => setNovo(true)}>+ Novo orçamento</button>}
      {ctx.podeOrcar && novo && (
        <form className="card form-grande" onSubmit={criar}>
          <h2>Novo orçamento</h2>
          <div className="grade">
            <label>Projeto ou evento<input autoFocus required minLength={2} maxLength={120} placeholder="Cantata de Natal" value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>Data do evento (opcional)<CampoData value={data} onChange={e => setData(e.target.value)} /></label>
          </div>
          <div className="acoes"><button className="btn">Criar</button><button type="button" className="btn btn-sec" onClick={() => setNovo(false)}>Cancelar</button></div>
        </form>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {orcs && orcs.length > 0 && (() => {
        const abertos = orcs.filter(o => o.status === 'rascunho' || o.status === 'aprovado')
        const t = totais(itens.filter(i => abertos.some(o => o.id === i.orcamento_id)))
        return <div className="tres">
          <div className="card"><small>Projetos abertos</small><b>{abertos.length}</b></div>
          <div className="card"><small>Falta comprar</small><b className="valor">{moeda(t.faltaComprar)}</b></div>
          <div className="card"><small>Já comprado</small><b className="valor">{moeda(t.pago)}</b></div>
        </div>
      })()}
      {orcs?.length === 0 && <div className="card"><p className="muted">Nenhum orçamento ainda.</p></div>}
      <ul className="projetos">{orcs?.map(o => {
        const t = totais(itens.filter(i => i.orcamento_id === o.id))
        const feito = t.total > 0 ? Math.round((t.pago / t.total) * 100) : 0
        return <li key={o.id}><button className="projeto" onClick={() => setAberto(o.id)}>
          <span className={`situacao ${o.status}`}>{STATUS_ORCAMENTO[o.status]}</span>
          <strong>{o.nome}</strong>
          <span className="muted">{o.data_projeto ? dataBR(o.data_projeto) : 'Sem data'} · {t.itensComprar} {t.itensComprar === 1 ? 'item' : 'itens'} a comprar</span>
          <b className="valor">{moeda(t.total)}</b>
          <span className="progresso" aria-hidden="true"><i style={{ width: `${feito}%` }} /></span>
          <small>{feito}% comprado</small>
        </button></li>
      })}</ul>
    </>
  )
}

function Detalhe({ ctx, abrir, o, itens, recarregar, voltar }: { abrir: (v: Vista) => void; ctx: Contexto; o: Orcamento; itens: ItemOrcamento[]; recarregar: () => Promise<void>; voltar: () => void }) {
  const [nome, setNome] = useState(o.nome)
  const [data, setData] = useState(o.data_projeto ?? '')
  const [status, setStatus] = useState(o.status)
  const [obs, setObs] = useState(o.observacoes ?? '')
  const [just, setJust] = useState(o.justificativa ?? '')
  const [editando, setEditando] = useState('')
  const [emCaixa, setEmCaixa] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [equipe, setEquipe] = useState<{ membro_id: string; funcao: string | null }[]>([])
  const [docs, setDocs] = useState<Documento[]>([])
  const [novo, setNovo] = useState({ origem: 'compra' as ItemOrcamento['origem'], equipamento: '', descricao: '', qtd: '1', valor: '', prioridade: 'media' as ItemOrcamento['prioridade'], link: '', grupo: '', link_similar: '', observacao: '', motivo: '' })
  const [membroNovo, setMembroNovo] = useState('')
  // Gasto já lançado de cada item. Fica vazio se o banco ainda não tem a coluna.
  const [noCaixa, setNoCaixa] = useState<Map<string, string | null>>(new Map())
  const [funcaoNova, setFuncaoNova] = useState('')
  const t = totais(itens)
  const c = cliente
  const [verPor, setVerPor] = useState<VerPor>(() => itens.some(i => i.grupo) ? 'grupo' : 'item')
  const pedacos = partes(itens, verPor)
  const fatias = pedacos.map((p, k) => ({ nome: p.nome, peso: p.valor, texto: moeda(p.valor), cor: CORES_PARTES[k % CORES_PARTES.length] }))
  const feito = t.total > 0 ? Math.round((t.pago / t.total) * 100) : 0

  const carregarCaixa = useCallback(async () => {
    const r = await cliente().from('orcamento_itens').select('id, caixa_id').eq('orcamento_id', o.id)
    if (!r.error && Array.isArray(r.data)) setNoCaixa(new Map((r.data as { id: string; caixa_id: string | null }[]).map(x => [x.id, x.caixa_id ?? null])))
  }, [o.id])
  useEffect(() => { void carregarCaixa() }, [carregarCaixa, itens.length])

  const carregarExtras = useCallback(async () => {
    const [e, d] = await Promise.all([
      c().from('orcamento_membros').select('membro_id, funcao').eq('orcamento_id', o.id),
      carregarDocumentosOrcamento(o.id).catch(() => null),
    ])
    if (!e.error) setEquipe(e.data as { membro_id: string; funcao: string | null }[])
    if (d) setDocs(d)
  }, [o.id])
  useEffect(() => { void carregarExtras() }, [carregarExtras])
  useEffect(() => {
    if (!ctx.ehAdmin) return
    void c().rpc('caixa_saldos').then(r => {
      const linha = Array.isArray(r.data) ? (r.data as { ministerio_id: string; saldo: number }[]).find(s => s.ministerio_id === ctx.vinculo.ministerio.id) : undefined
      setEmCaixa(linha ? Number(linha.saldo) : null)
    })
  }, [c, ctx.ehAdmin, ctx.vinculo.ministerio.id])

  const falha = (msg = 'Não foi possível salvar. Tente de novo.') => setErro(msg)
  const op = async (fn: () => PromiseLike<{ error: unknown }>, depois: () => Promise<void> = recarregar) => {
    setErro('')
    const { error } = await fn()
    if (error) return falha()
    await depois()
  }

  const salvarCabecalho = (ev: FormEvent) => { ev.preventDefault(); void op(() => c().from('orcamentos').update({ nome: nome.trim(), data_projeto: data || null, status, observacoes: obs.trim() || null, ...(o.justificativa !== undefined ? { justificativa: just.trim() || null } : {}) }).eq('id', o.id)) }

  async function adicionar(ev: FormEvent) {
    ev.preventDefault()
    const qtd = Number(novo.qtd)
    if (!Number.isInteger(qtd) || qtd < 1) return falha('Quantidade inválida.')
    let descricao = novo.descricao.trim()
    let valor = lerValor(novo.valor)
    if (Number.isNaN(valor)) return falha('Valor inválido. Use o formato 1.234,56.')
    let equipamento_id: string | null = null
    if (novo.origem === 'estoque') {
      const e = ctx.equipamentos.find(x => x.id === novo.equipamento)
      if (!e) return falha('Escolha o equipamento do estoque.')
      equipamento_id = e.id; descricao = e.nome; valor = valor ?? e.valor_centavos ?? 0
    }
    if (!descricao) return falha('Descreva o item.')
    if ([novo.link, novo.link_similar].some(l => l && !/^https?:\/\/\S+$/i.test(l))) return falha('O link precisa começar com http:// ou https://.')
    await op(() => c().from('orcamento_itens').insert({
      orcamento_id: o.id, ministerio_id: ctx.vinculo.ministerio.id, origem: novo.origem, equipamento_id, descricao, quantidade: qtd,
      valor_unit_centavos: valor ?? 0, prioridade: novo.prioridade, link: novo.link || null,
      ...(novo.link_similar ? { link_similar: novo.link_similar } : {}), ...(novo.observacao.trim() ? { observacao: novo.observacao.trim() } : {}), ...(novo.motivo.trim() ? { motivo: novo.motivo.trim() } : {}),
      ...(novo.grupo.trim() ? { grupo: novo.grupo.trim() } : {}), ordem: 1 + Math.max(0, ...itens.map(i => i.ordem ?? 0)),
    }))
    setNovo({ ...novo, equipamento: '', descricao: '', qtd: '1', valor: '', link: '', link_similar: '', observacao: '', motivo: '' })
  }

  async function anexar(arquivo: File | undefined) {
    if (!arquivo) return
    try { await enviarDocumento(ctx.vinculo.ministerio.id, { orcamentoId: o.id }, arquivo, 'outro'); await carregarExtras() }
    catch (x) { const m = (x as Error).message; falha(/^(Use|O arquivo)/.test(m) ? m : 'Não foi possível enviar o documento.') }
  }
  async function abrirDoc(d: Documento) { const u = await urlAssinada('documentos', d.path, 300); if (u) window.open(u, '_blank', 'noopener') }

  async function excluir() {
    if (!await confirmar(`Excluir o orçamento "${o.nome}" e seus itens?`, 'Excluir', true)) return
    const { error } = await c().from('orcamentos').delete().eq('id', o.id)
    if (error) return falha('Só administradores podem excluir.')
    avisar('Orçamento excluído')
    await recarregar(); voltar()
  }

  const grupos = useMemo(() => emGrupos(itens), [itens])
  const pastas = grupos.map(g => g.grupo).filter(Boolean)
  const membrosLivres = ctx.membros.filter(m => m.ativo && !equipe.some(e => e.membro_id === m.id))
  const nomeMembro = (id: string) => ctx.membros.find(m => m.id === id)?.nome ?? 'Membro'
  const editar = ctx.podeOrcar
  const texto = textoWhatsApp(o, itens, ctx.vinculo.ministerio.nome)

  return (
    <>
      <div className="no-print">
        <button className="btn btn-sec" onClick={voltar}>← Orçamentos</button>
        <h1>{o.nome}</h1>
        <section className="card orc-topo" aria-label="Resumo do projeto">
          <div className="orc-total"><small>Total a gastar</small><strong className="valor">{moeda(t.total)}</strong>
            <span className="progresso" aria-hidden="true"><i style={{ width: `${feito}%` }} /></span>
            <small>{feito}% comprado · {t.itensComprados} de {t.itensComprar} {t.itensComprar === 1 ? 'item' : 'itens'}</small></div>
          <div className="orc-numeros">
            <div><small>Já comprado</small><b className="valor">{moeda(t.pago)}</b></div>
            <div><small>Falta comprar</small><b className="valor">{moeda(t.faltaComprar)}</b></div>
            <div><small>Do estoque</small><b className="valor">{moeda(t.estoque)}</b></div>
          </div>
        </section>
        {fatias.length > 0 && <section className="card orc-grafico" aria-label="Para onde vai o dinheiro">
          <h2>Para onde vai o dinheiro</h2>
          <div className="chips" role="group" aria-label="Dividir por">{([['grupo', 'Pasta'], ['item', 'Item'], ['prioridade', 'Prioridade']] as const).map(([k, r]) => <button type="button" key={k} className="chip" aria-pressed={verPor === k} onClick={() => setVerPor(k)}>{r}</button>)}</div>
          <Grafico key={verPor} fatias={fatias} numero={String(fatias.length)} legenda={fatias.length === 1 ? 'parte' : 'partes'} />
        </section>}
        <div className="acoes">
          <button className="btn" onClick={() => window.print()}>Gerar relatório (PDF)</button>
          <a className="btn btn-sec" href={linkWhatsApp(texto)} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
          {ctx.ehAdmin && <button className="btn btn-perigo" onClick={() => void excluir()}>Excluir</button>}
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {emCaixa !== null && t.faltaComprar > 0 && <p className="aviso">O caixa tem <strong className="valor">{moeda(emCaixa)}</strong>. {emCaixa >= t.faltaComprar
          ? 'Dá para comprar o que falta.' : <>Faltam <strong className="valor">{moeda(t.faltaComprar - emCaixa)}</strong> para este projeto.</>}</p>}

        <details className="card dobra"><summary>Dados do projeto</summary>
        <form className="form-grande" onSubmit={salvarCabecalho}>
          <div className="grade">
            <label>Nome<input required disabled={!editar} minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>Data<CampoData disabled={!editar} value={data} onChange={e => setData(e.target.value)} /></label>
            <label>Situação<Seletor disabled={!editar} value={status} onChange={e => setStatus(e.target.value as Orcamento['status'])}>
              {Object.entries(STATUS_ORCAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></label>
          </div>
          <label>Justificativa do valor<textarea rows={3} maxLength={2000} disabled={!editar} placeholder="Por que esse projeto e esse valor" value={just} onChange={e => setJust(e.target.value)} /></label>
          <label>Observações<textarea rows={2} maxLength={2000} disabled={!editar} value={obs} onChange={e => setObs(e.target.value)} /></label>
          {editar && <div className="acoes"><button className="btn">Salvar dados</button></div>}
        </form>
        </details>

        <section className="card" aria-labelledby="h-itens">
          <h2 id="h-itens">Itens ({itens.length})</h2>
          {itens.length === 0 && <p className="muted">Nenhum item ainda.</p>}
          {grupos.map(g => <div key={g.grupo} className="grupo-local">
          {(g.grupo || grupos.length > 1) && <h2><span>{g.grupo || 'Sem pasta'}</span><span className="valor">{moeda(g.total)}</span></h2>}
          <ul className="lista">{g.itens.map(i => (
            <li key={i.id} className="doc item-orc">
              <label className="marcar">
                {i.origem !== 'estoque' && <input type="checkbox" disabled={!editar} checked={i.comprado} aria-label={`Comprado: ${i.descricao}`} onChange={e => void op(() => c().from('orcamento_itens').update({ comprado: e.target.checked }).eq('id', i.id))} />}
                <span className="linha-corpo"><strong style={i.comprado ? { textDecoration: 'line-through' } : undefined}>{i.quantidade}× {i.descricao}</strong>
                  <span className="muted">{ORIGEM[i.origem]}{i.origem !== 'estoque' ? ` · prioridade ${PRIORIDADE[i.prioridade].toLowerCase()}` : ''} · {moeda(subtotal(i))}
                    {i.link && <> · <a href={i.link} target="_blank" rel="noopener noreferrer">onde comprar</a></>}
                    {i.link_similar && <> · <a href={i.link_similar} target="_blank" rel="noopener noreferrer">parecido</a></>}</span>
                  {i.observacao && <span className="muted">Obs.: {i.observacao}</span>}
                  {i.motivo && <span className="muted">Por que: {i.motivo}</span>}</span>
              </label>
              {editar && <div className="item-acoes">
                <button className="btn btn-sec" aria-label={`Editar ${i.descricao}`} aria-expanded={editando === i.id} onClick={() => setEditando(editando === i.id ? '' : i.id)}>Editar</button>
                <button className="btn btn-sec" aria-label={`Remover ${i.descricao}`} onClick={() => void op(() => c().from('orcamento_itens').delete().eq('id', i.id))}>Remover</button>
              </div>}
              {editar && i.comprado && i.origem !== 'estoque' && <LigarCompra ctx={ctx} i={i} noCaixa={noCaixa.get(i.id)}
                aoEstocar={() => abrir({ t: 'form', compra: { item: i.id, nome: i.descricao, valor_centavos: i.valor_unit_centavos, quantidade: i.quantidade } })}
                aoLancar={carregarCaixa} />}
              {editar && editando === i.id && <EditarItem i={i} fechar={() => setEditando('')} salvo={async () => { setEditando(''); avisar('Item salvo'); await recarregar() }} />}
            </li>))}</ul>
          </div>)}
          {editar && (
            <details className="dobra" open={itens.length === 0}><summary>+ Adicionar item</summary>
            <form className="envio" onSubmit={adicionar}>
              <div className="grade">
                <label>Origem<Seletor value={novo.origem} onChange={e => setNovo({ ...novo, origem: e.target.value as ItemOrcamento['origem'] })}>
                  {Object.entries(ORIGEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></label>
                {novo.origem === 'estoque' ? (
                  <label>Equipamento<Seletor value={novo.equipamento} onChange={e => setNovo({ ...novo, equipamento: e.target.value })}>
                    <option value="">Escolha…</option>{ctx.equipamentos.filter(e => e.situacao !== 'baixado').map(e => <option key={e.id} value={e.id}>{e.codigo ? `${e.codigo} · ` : ''}{e.nome}</option>)}</Seletor></label>
                ) : <label>Descrição<input maxLength={160} value={novo.descricao} onChange={e => setNovo({ ...novo, descricao: e.target.value })} /></label>}
                <label>Pasta (opcional)<input maxLength={60} list="pastas" placeholder="Periféricos, Pilhas…" value={novo.grupo} onChange={e => setNovo({ ...novo, grupo: e.target.value })} /></label>
                <datalist id="pastas">{pastas.map(p => <option key={p} value={p} />)}</datalist>
                <label>Quantidade<input inputMode="numeric" value={novo.qtd} onChange={e => setNovo({ ...novo, qtd: e.target.value })} /></label>
                <label>Valor unitário (R$)<input inputMode="decimal" placeholder={novo.origem === 'estoque' ? 'usa o valor do estoque' : '0,00'} value={novo.valor} onChange={e => setNovo({ ...novo, valor: e.target.value })} /></label>
                {novo.origem !== 'estoque' && <label>Prioridade<Seletor value={novo.prioridade} onChange={e => setNovo({ ...novo, prioridade: e.target.value as ItemOrcamento['prioridade'] })}>
                  {Object.entries(PRIORIDADE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></label>}
                {novo.origem !== 'estoque' && <label>Onde comprar (link)<input type="url" maxLength={300} placeholder="https://" value={novo.link} onChange={e => setNovo({ ...novo, link: e.target.value })} /></label>}
                {novo.origem !== 'estoque' && <label>Ou um parecido (link)<input type="url" maxLength={300} placeholder="https://" value={novo.link_similar} onChange={e => setNovo({ ...novo, link_similar: e.target.value })} /></label>}
                <label>Observação<input maxLength={500} value={novo.observacao} onChange={e => setNovo({ ...novo, observacao: e.target.value })} /></label>
                <label>Por que precisa<input maxLength={500} value={novo.motivo} onChange={e => setNovo({ ...novo, motivo: e.target.value })} /></label>
              </div>
              <div className="acoes"><button className="btn">Adicionar</button></div>
            </form>
            </details>
          )}
        </section>

        <details className="card dobra"><summary>Equipe ({equipe.length})</summary>
          {equipe.length === 0 && <p className="muted">Ninguém escalado.</p>}
          <ul className="lista">{equipe.map(e => (
            <li key={e.membro_id} className="doc"><div className="linha-corpo"><strong>{nomeMembro(e.membro_id)}</strong><span className="muted">{e.funcao ?? ''}</span></div>
              {editar && <button className="btn btn-sec" aria-label={`Tirar ${nomeMembro(e.membro_id)} da equipe`} onClick={() => void op(() => c().from('orcamento_membros').delete().eq('orcamento_id', o.id).eq('membro_id', e.membro_id), carregarExtras)}>Tirar</button>}</li>))}</ul>
          {editar && membrosLivres.length > 0 && (
            <div className="com-botao">
              <Seletor aria-label="Membro" value={membroNovo} onChange={e => setMembroNovo(e.target.value)}><option value="">Escolha o membro…</option>{membrosLivres.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</Seletor>
              <input aria-label="Função na equipe" placeholder="Função" maxLength={60} value={funcaoNova} onChange={e => setFuncaoNova(e.target.value)} />
              <button className="btn btn-sec" disabled={!membroNovo} onClick={() => void op(() => c().from('orcamento_membros').insert({ orcamento_id: o.id, membro_id: membroNovo, ministerio_id: ctx.vinculo.ministerio.id, funcao: funcaoNova.trim() || null }), carregarExtras).then(() => { setMembroNovo(''); setFuncaoNova('') })}>Escalar</button>
            </div>
          )}
        </details>

        <details className="card dobra"><summary>Documentos ({docs.length})</summary>
          {docs.length === 0 && <p className="muted">Nenhum documento.</p>}
          <ul className="lista">{docs.map(d => (
            <li key={d.id} className="doc"><button className="linha" onClick={() => void abrirDoc(d)}><span className="linha-corpo"><strong>{d.nome}</strong>
              <span className="muted">{CATEGORIA_DOC[d.categoria]} · {tamanhoLegivel(d.tamanho)}</span></span></button>
              {editar && <button className="btn btn-sec" aria-label={`Excluir ${d.nome}`} onClick={() => void excluirDocumento(d).then(carregarExtras)}>Excluir</button>}</li>))}</ul>
          {editar && <label className="envio">Anexar arquivo (PDF ou imagem, até 5 MB)
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => { void anexar(e.target.files?.[0]); e.target.value = '' }} /></label>}
        </details>
      </div>

      <article className="so-impressao">
        <div className="resumo-relatorio">
          <Capa titulo={o.nome} ministerio={ctx.vinculo.ministerio.nome} />
          <p>{o.data_projeto ? `Data do evento: ${dataBR(o.data_projeto)} · ` : ''}Situação: {STATUS_ORCAMENTO[o.status]}</p>
          {o.justificativa && <p>{o.justificativa}</p>}
          <div className="pdf-numeros">
            <div><small>Total a gastar</small><b>{moeda(t.total)}</b></div>
            {emCaixa !== null && <div><small>Em caixa</small><b>{moeda(emCaixa)}</b></div>}
            {emCaixa !== null ? <div><small>Falta arrecadar</small><b>{moeda(Math.max(0, t.faltaComprar - emCaixa))}</b></div> : <div><small>Falta comprar</small><b>{moeda(t.faltaComprar)}</b></div>}
            {t.pago > 0 && <div><small>Já comprado</small><b>{moeda(t.pago)}</b></div>}
          </div>
          {fatias.length > 0 && <Grafico key={verPor} fatias={fatias} numero={String(fatias.length)} legenda={fatias.length === 1 ? 'parte' : 'partes'} />}
          <table>
            <thead><tr><th>Item</th><th>Qtd</th><th>Unitário</th><th>Subtotal</th></tr></thead>
            {grupos.map(g => <tbody key={g.grupo}>
              {grupos.length > 1 && <tr className="pdf-pasta"><th colSpan={3}>{g.grupo || 'Sem pasta'}</th><th>{moeda(g.total)}</th></tr>}
              {g.itens.map(i => <tr key={i.id}><td>{i.descricao}{i.origem === 'estoque' ? ' (do estoque)' : i.comprado ? ' (comprado)' : ''}
                {(i.motivo || i.observacao) && <div className="pdf-item">{[i.motivo, i.observacao && `Obs.: ${i.observacao}`].filter(Boolean).join(' · ')}</div>}
                {i.link && <div className="pdf-item"><a href={i.link}>Onde comprar</a>{i.link_similar && <> · <a href={i.link_similar}>Parecido</a></>}</div>}</td>
                <td>{i.quantidade}</td><td>{moeda(i.valor_unit_centavos)}</td><td>{moeda(subtotal(i))}</td></tr>)}
            </tbody>)}
          </table>
          {equipe.length > 0 && <p>Equipe: {equipe.map(e => `${nomeMembro(e.membro_id)}${e.funcao ? ` (${e.funcao})` : ''}`).join(', ')}</p>}
          {o.observacoes && <p>{o.observacoes}</p>}
          <p className="pdf-item">Preços estimados, sem frete.</p>
          <Assinaturas />
        </div>
      </article>
    </>
  )
}

function EditarItem({ i, fechar, salvo }: { i: ItemOrcamento; fechar: () => void; salvo: () => Promise<void> }) {
  const [f, setF] = useState({ descricao: i.descricao, qtd: String(i.quantidade), valor: centavosParaTexto(i.valor_unit_centavos), link: i.link ?? '', link_similar: i.link_similar ?? '', observacao: i.observacao ?? '', motivo: i.motivo ?? '' })
  const [erro, setErro] = useState('')
  const campo = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) })
  // Banco sem as colunas novas: não manda o que não existe.
  const temDetalhe = i.observacao !== undefined

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const qtd = Number(f.qtd), valor = lerValor(f.valor)
    if (!Number.isInteger(qtd) || qtd < 1) return setErro('Quantidade inválida.')
    if (Number.isNaN(valor)) return setErro('Valor inválido. Use o formato 1.234,56.')
    if (!f.descricao.trim()) return setErro('Descreva o item.')
    if ([f.link, f.link_similar].some(l => l && !/^https?:\/\/\S+$/i.test(l))) return setErro('O link precisa começar com http:// ou https://.')
    const { error } = await cliente().from('orcamento_itens').update({
      descricao: f.descricao.trim(), quantidade: qtd, valor_unit_centavos: valor ?? 0, link: f.link || null,
      ...(temDetalhe ? { link_similar: f.link_similar || null, observacao: f.observacao.trim() || null, motivo: f.motivo.trim() || null } : {}),
    }).eq('id', i.id)
    if (error) return setErro('Não foi possível salvar.')
    await salvo()
  }

  return (
    <form className="item-editar form-grande" onSubmit={salvar}>
      <div className="grade">
        <label>O que é<input required maxLength={160} {...campo('descricao')} /></label>
        <label>Quantidade<input inputMode="numeric" {...campo('qtd')} /></label>
        <label>Valor de cada (R$)<input inputMode="decimal" {...campo('valor')} /></label>
        <label>Onde comprar (link)<input type="url" maxLength={300} placeholder="https://" {...campo('link')} /></label>
        {temDetalhe && <label>Ou um parecido (link)<input type="url" maxLength={300} placeholder="https://" {...campo('link_similar')} /></label>}
        {temDetalhe && <label>Observação<input maxLength={500} {...campo('observacao')} /></label>}
        {temDetalhe && <label>Por que precisa<input maxLength={500} {...campo('motivo')} /></label>}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes"><button className="btn">Salvar item</button><button type="button" className="btn btn-sec" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}
