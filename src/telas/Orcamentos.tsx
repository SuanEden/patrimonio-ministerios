import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarDocumentosOrcamento, cliente, enviarDocumento, excluirDocumento, urlAssinada } from '../lib/dados'
import { CATEGORIA_DOC, dataBR, lerValor, moeda, tamanhoLegivel } from '../lib/formato'
import {
  emGrupos, linkWhatsApp, ORIGEM, PRIORIDADE, STATUS_ORCAMENTO, subtotal, textoWhatsApp, totais,
  type ItemOrcamento, type Orcamento,
} from '../lib/orcamento'
import type { Documento } from '../lib/tipos'
import { Seletor } from './Seletor'
import { avisar, confirmar } from '../lib/interacao'
import { CampoData } from './Data'
import { ImportarOrcamento } from './ImportarOrcamento'

const COLUNAS_ITEM = 'id, orcamento_id, origem, equipamento_id, descricao, quantidade, valor_unit_centavos, prioridade, link, comprado, grupo, ordem'

export function Orcamentos({ ctx }: { ctx: Contexto }) {
  const [orcs, setOrcs] = useState<Orcamento[] | null>(null)
  const [itens, setItens] = useState<ItemOrcamento[]>([])
  const [aberto, setAberto] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [data, setData] = useState('')
  const [erro, setErro] = useState('')
  const m = ctx.vinculo.ministerio.id

  const carregar = useCallback(async () => {
    const c = cliente()
    const [o, comGrupo] = await Promise.all([
      c.from('orcamentos').select('id, nome, data_projeto, responsavel_id, status, observacoes').eq('ministerio_id', m).order('criado_em', { ascending: false }).limit(200),
      c.from('orcamento_itens').select(COLUNAS_ITEM).eq('ministerio_id', m).limit(5000),
    ])
    // Banco sem a coluna de pasta: carrega sem ela.
    let i: { data: unknown; error: unknown } = comGrupo
    if (i.error) i = await c.from('orcamento_itens').select(COLUNAS_ITEM.replace(', grupo', '')).eq('ministerio_id', m).limit(5000)
    if (o.error || i.error) return setErro('Não foi possível carregar os orçamentos.')
    setOrcs(o.data as unknown as Orcamento[]); setItens(i.data as unknown as ItemOrcamento[]); setErro('')
  }, [m])
  useEffect(() => { void carregar() }, [carregar])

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
  if (atual) return <Detalhe ctx={ctx} o={atual} itens={itens.filter(i => i.orcamento_id === atual.id)} recarregar={carregar} voltar={() => setAberto(null)} />
  return (
    <>
      <h1>Orçamentos</h1>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {ctx.podeEditar && (
        <form className="card form-grande" onSubmit={criar}>
          <h2>Novo orçamento</h2>
          <div className="grade">
            <label>Projeto ou evento<input required minLength={2} maxLength={120} placeholder="Cantata de Natal" value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>Data do evento (opcional)<CampoData value={data} onChange={e => setData(e.target.value)} /></label>
          </div>
          <div className="acoes"><button className="btn">Criar</button></div>
        </form>
      )}
      {ctx.podeEditar && orcs && <ImportarOrcamento ministerioId={m} nomes={orcs.map(o => o.nome)} aoImportar={async id => { await carregar(); setAberto(id) }} />}
      {orcs?.length === 0 && <div className="card"><p className="muted">Nenhum orçamento ainda.</p></div>}
      <ul className="lista">{orcs?.map(o => {
        const t = totais(itens.filter(i => i.orcamento_id === o.id))
        return <li key={o.id}><button className="linha" onClick={() => setAberto(o.id)}>
          <span className="linha-corpo"><strong>{o.nome}</strong>
            <span className="muted">{o.data_projeto ? dataBR(o.data_projeto) + ' · ' : ''}{STATUS_ORCAMENTO[o.status]} · a gastar <span className="valor">{moeda(t.total)}</span></span></span></button></li>
      })}</ul>
    </>
  )
}

function Detalhe({ ctx, o, itens, recarregar, voltar }: { ctx: Contexto; o: Orcamento; itens: ItemOrcamento[]; recarregar: () => Promise<void>; voltar: () => void }) {
  const [nome, setNome] = useState(o.nome)
  const [data, setData] = useState(o.data_projeto ?? '')
  const [status, setStatus] = useState(o.status)
  const [obs, setObs] = useState(o.observacoes ?? '')
  const [erro, setErro] = useState('')
  const [equipe, setEquipe] = useState<{ membro_id: string; funcao: string | null }[]>([])
  const [docs, setDocs] = useState<Documento[]>([])
  const [novo, setNovo] = useState({ origem: 'compra' as ItemOrcamento['origem'], equipamento: '', descricao: '', qtd: '1', valor: '', prioridade: 'media' as ItemOrcamento['prioridade'], link: '', grupo: '' })
  const [membroNovo, setMembroNovo] = useState('')
  const [funcaoNova, setFuncaoNova] = useState('')
  const t = totais(itens)
  const c = cliente

  const carregarExtras = useCallback(async () => {
    const [e, d] = await Promise.all([
      c().from('orcamento_membros').select('membro_id, funcao').eq('orcamento_id', o.id),
      carregarDocumentosOrcamento(o.id).catch(() => null),
    ])
    if (!e.error) setEquipe(e.data as { membro_id: string; funcao: string | null }[])
    if (d) setDocs(d)
  }, [o.id])
  useEffect(() => { void carregarExtras() }, [carregarExtras])

  const falha = (msg = 'Não foi possível salvar. Tente de novo.') => setErro(msg)
  const op = async (fn: () => PromiseLike<{ error: unknown }>, depois: () => Promise<void> = recarregar) => {
    setErro('')
    const { error } = await fn()
    if (error) return falha()
    await depois()
  }

  const salvarCabecalho = (ev: FormEvent) => { ev.preventDefault(); void op(() => c().from('orcamentos').update({ nome: nome.trim(), data_projeto: data || null, status, observacoes: obs.trim() || null }).eq('id', o.id)) }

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
    if (novo.link && !/^https?:\/\/\S+$/i.test(novo.link)) return falha('O link precisa começar com http:// ou https://.')
    await op(() => c().from('orcamento_itens').insert({
      orcamento_id: o.id, ministerio_id: ctx.vinculo.ministerio.id, origem: novo.origem, equipamento_id, descricao, quantidade: qtd,
      valor_unit_centavos: valor ?? 0, prioridade: novo.prioridade, link: novo.link || null,
      ...(novo.grupo.trim() ? { grupo: novo.grupo.trim() } : {}), ordem: 1 + Math.max(0, ...itens.map(i => i.ordem ?? 0)),
    }))
    setNovo({ ...novo, equipamento: '', descricao: '', qtd: '1', valor: '', link: '' })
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
  const ordenados = grupos.flatMap(g => g.itens)
  const pastas = grupos.map(g => g.grupo).filter(Boolean)
  const membrosLivres = ctx.membros.filter(m => m.ativo && !equipe.some(e => e.membro_id === m.id))
  const nomeMembro = (id: string) => ctx.membros.find(m => m.id === id)?.nome ?? 'Membro'
  const editar = ctx.podeEditar
  const texto = textoWhatsApp(o, itens, ctx.vinculo.ministerio.nome)

  return (
    <>
      <div className="no-print">
        <button className="btn btn-sec" onClick={voltar}>← Orçamentos</button>
        <h1>{o.nome}</h1>
        <div className="resumo">
          <div className="card"><p className="muted">A gastar</p><strong className="numero valor">{moeda(t.total)}</strong></div>
          <div className="card"><p className="muted">Já comprado</p><strong className="numero valor">{moeda(t.pago)}</strong></div>
          <div className="card"><p className="muted">Falta comprar</p><strong className="numero valor">{moeda(t.faltaComprar)}</strong></div>
          <div className="card"><p className="muted">Do estoque</p><strong className="numero valor">{moeda(t.estoque)}</strong></div>
        </div>
        <div className="acoes">
          <button className="btn" onClick={() => window.print()}>Imprimir / salvar PDF</button>
          <a className="btn btn-sec" href={linkWhatsApp(texto)} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
          {ctx.ehAdmin && <button className="btn btn-perigo" onClick={() => void excluir()}>Excluir</button>}
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}

        <form className="card form-grande" onSubmit={salvarCabecalho}>
          <h2>Dados</h2>
          <div className="grade">
            <label>Nome<input required disabled={!editar} minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>Data<CampoData disabled={!editar} value={data} onChange={e => setData(e.target.value)} /></label>
            <label>Situação<Seletor disabled={!editar} value={status} onChange={e => setStatus(e.target.value as Orcamento['status'])}>
              {Object.entries(STATUS_ORCAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Seletor></label>
          </div>
          <label>Observações<textarea rows={2} maxLength={2000} disabled={!editar} value={obs} onChange={e => setObs(e.target.value)} /></label>
          {editar && <div className="acoes"><button className="btn">Salvar dados</button></div>}
        </form>

        <section className="card" aria-labelledby="h-itens">
          <h2 id="h-itens">Itens ({itens.length})</h2>
          {itens.length === 0 && <p className="muted">Nenhum item ainda.</p>}
          {grupos.map(g => <div key={g.grupo} className="grupo-local">
          {(g.grupo || grupos.length > 1) && <h2><span>{g.grupo || 'Sem pasta'}</span><span className="valor">{moeda(g.total)}</span></h2>}
          <ul className="lista">{g.itens.map(i => (
            <li key={i.id} className="doc">
              <label className="marcar">
                {i.origem !== 'estoque' && <input type="checkbox" disabled={!editar} checked={i.comprado} aria-label={`Comprado: ${i.descricao}`} onChange={e => void op(() => c().from('orcamento_itens').update({ comprado: e.target.checked }).eq('id', i.id))} />}
                <span className="linha-corpo"><strong style={i.comprado ? { textDecoration: 'line-through' } : undefined}>{i.quantidade}× {i.descricao}</strong>
                  <span className="muted">{ORIGEM[i.origem]}{i.origem !== 'estoque' ? ` · prioridade ${PRIORIDADE[i.prioridade].toLowerCase()}` : ''} · {moeda(subtotal(i))}
                    {i.link && <> · <a href={i.link} target="_blank" rel="noopener noreferrer">link</a></>}</span></span>
              </label>
              {editar && <button className="btn btn-sec" aria-label={`Remover ${i.descricao}`} onClick={() => void op(() => c().from('orcamento_itens').delete().eq('id', i.id))}>Remover</button>}
            </li>))}</ul>
          </div>)}
          {editar && (
            <form className="envio" onSubmit={adicionar}>
              <h3>Adicionar item</h3>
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
                {novo.origem !== 'estoque' && <label>Link (loja)<input type="url" maxLength={300} placeholder="https://" value={novo.link} onChange={e => setNovo({ ...novo, link: e.target.value })} /></label>}
              </div>
              <div className="acoes"><button className="btn">Adicionar</button></div>
            </form>
          )}
        </section>

        <section className="card" aria-labelledby="h-eq">
          <h2 id="h-eq">Equipe</h2>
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
        </section>

        <section className="card" aria-labelledby="h-od">
          <h2 id="h-od">Documentos (cotações, comprovantes)</h2>
          {docs.length === 0 && <p className="muted">Nenhum documento.</p>}
          <ul className="lista">{docs.map(d => (
            <li key={d.id} className="doc"><button className="linha" onClick={() => void abrirDoc(d)}><span className="linha-corpo"><strong>{d.nome}</strong>
              <span className="muted">{CATEGORIA_DOC[d.categoria]} · {tamanhoLegivel(d.tamanho)}</span></span></button>
              {editar && <button className="btn btn-sec" aria-label={`Excluir ${d.nome}`} onClick={() => void excluirDocumento(d).then(carregarExtras)}>Excluir</button>}</li>))}</ul>
          {editar && <label className="envio">Anexar arquivo (PDF ou imagem, até 5 MB)
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => { void anexar(e.target.files?.[0]); e.target.value = '' }} /></label>}
        </section>
      </div>

      <article className="so-impressao">
        <h1>{o.nome}</h1>
        <p>{ctx.vinculo.ministerio.nome}{o.data_projeto ? ` · ${dataBR(o.data_projeto)}` : ''} · {STATUS_ORCAMENTO[o.status]}</p>
        <table>
          <thead><tr><th>Item</th><th>Origem</th><th>Qtd</th><th>Unitário</th><th>Subtotal</th><th>Comprado</th></tr></thead>
          <tbody>{ordenados.map(i => <tr key={i.id}><td>{i.grupo ? `${i.grupo}: ` : ''}{i.descricao}</td><td>{ORIGEM[i.origem]}</td><td>{i.quantidade}</td><td>{moeda(i.valor_unit_centavos)}</td><td>{moeda(subtotal(i))}</td><td>{i.origem === 'estoque' ? '—' : i.comprado ? 'Sim' : 'Não'}</td></tr>)}</tbody>
        </table>
        <p><strong>Total a gastar: {moeda(t.total)}</strong> · Já comprado: {moeda(t.pago)} · Falta: {moeda(t.faltaComprar)} · Do estoque: {moeda(t.estoque)}</p>
        {equipe.length > 0 && <p>Equipe: {equipe.map(e => `${nomeMembro(e.membro_id)}${e.funcao ? ` (${e.funcao})` : ''}`).join(', ')}</p>}
        {o.observacoes && <p>{o.observacoes}</p>}
      </article>
    </>
  )
}
