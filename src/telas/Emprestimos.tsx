import { useCallback, useEffect, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { dataBR } from '../lib/formato'
import type { ItemCatalogo, PedidoEmprestimo } from '../lib/tipos'
import { CampoData } from './Data'
import { Vincular } from './Vincular'
import { avisar } from '../lib/interacao'

const STATUS: Record<PedidoEmprestimo['status'], string> = { pendente: 'Aguardando resposta', aprovado: 'Emprestado', recusado: 'Recusado', devolvido: 'Devolvido', cancelado: 'Cancelado' }
const traduz = (m: string) => /não está disponível|Sem permissão|não permitida|aberto/.test(m) ? (m.includes('aberto') ? 'Já existe um pedido em aberto para este equipamento.' : m) : 'Não foi possível concluir. Tente de novo.'

export function Emprestimos({ ctx }: { ctx: Contexto }) {
  const [catalogo, setCatalogo] = useState<ItemCatalogo[]>([])
  const [pedidos, setPedidos] = useState<PedidoEmprestimo[]>([])
  const [erro, setErro] = useState('')
  const [msg, setMsg] = useState('')
  const [prevista, setPrevista] = useState('')
  const [mensagem, setMensagem] = useState('')
  const meu = ctx.vinculo.ministerio.id
  const [painel, setPainel] = useState<'' | 'pedir' | 'liberar'>('')
  const [lado, setLado] = useState<'recebidos' | 'feitos'>('recebidos')
  // Só patrimônio solto pode ser emprestado (o banco confere).
  const podemSair = ctx.equipamentos.filter(e => e.tipo === 'patrimonio' && !e.anexado_a && e.situacao !== 'baixado')
  const [liberados, setLiberados] = useState<Set<string>>(new Set())
  const jaLiberados = podemSair.filter(e => e.emprestavel).map(e => e.id)

  async function salvarLiberados() {
    setMsg(''); setErro('')
    const novos = [...liberados].filter(id => !jaLiberados.includes(id))
    const tirar = jaLiberados.filter(id => !liberados.has(id))
    const db = cliente()
    const r = [
      novos.length ? await db.from('equipamentos').update({ emprestavel: true }).in('id', novos) : null,
      tirar.length ? await db.from('equipamentos').update({ emprestavel: false }).in('id', tirar) : null,
    ]
    await ctx.recarregar()
    if (r.some(x => x?.error)) return setErro('Não foi possível salvar. Tente de novo.')
    avisar('Itens liberados atualizados'); setPainel('')
  }

  const carregar = useCallback(async () => {
    const c = cliente()
    const [cat, ped] = await Promise.all([
      ctx.podeEditar ? c.rpc('catalogo_emprestimo') : Promise.resolve({ data: [], error: null }),
      c.from('emprestimos_ministerios').select('*').order('criado_em', { ascending: false }).limit(100),
    ])
    if (cat.error || ped.error) return setErro('Não foi possível carregar os empréstimos.')
    setCatalogo((cat.data as ItemCatalogo[]).filter(i => i.ministerio_id !== meu))
    setPedidos(ped.data as unknown as PedidoEmprestimo[])
    setErro('')
  }, [ctx.podeEditar, meu])
  useEffect(() => { void carregar() }, [carregar])

  async function pedir(i: ItemCatalogo) {
    setMsg(''); setErro('')
    const { error } = await cliente().from('emprestimos_ministerios').insert({
      equipamento_id: i.id, origem_id: i.ministerio_id, destino_id: meu, devolucao_prevista: prevista || null, mensagem: mensagem.trim() || null,
    })
    if (error) return setErro(traduz(error.message))
    setMsg(`Pedido enviado ao ministério ${i.ministerio_nome}.`)
    setPainel(''); setLado('feitos')
    await carregar()
  }

  async function andamento(p: PedidoEmprestimo, status: PedidoEmprestimo['status']) {
    setMsg(''); setErro('')
    const { error } = await cliente().from('emprestimos_ministerios').update({ status }).eq('id', p.id)
    if (error) setErro(traduz(error.message))
    await ctx.recarregar()
    await carregar()
  }

  const recebidos = pedidos.filter(p => p.origem_id === meu)
  const feitos = pedidos.filter(p => p.destino_id === meu)
  const lista = lado === 'recebidos' ? recebidos : feitos
  const esperando = recebidos.filter(p => p.status === 'pendente').length
  const abrirPainel = (p: 'pedir' | 'liberar') => { setMsg(''); setErro(''); if (p === 'liberar') setLiberados(new Set(jaLiberados)); setPainel(x => x === p ? '' : p) }

  return (
    <>
      <ol className="como-funciona" aria-label="Como funciona">
        <li><b aria-hidden="true">1</b><span><strong>Pedir</strong>Um ministério pede um item de outro.</span></li>
        <li><b aria-hidden="true">2</b><span><strong>Aprovar</strong>O dono do item aprova e empresta.</span></li>
        <li><b aria-hidden="true">3</b><span><strong>Devolver</strong>Voltou, o dono marca como devolvido.</span></li>
      </ol>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}
      {ctx.podeEditar && <div className="acoes">
        <button className="btn" aria-expanded={painel === 'pedir'} onClick={() => abrirPainel('pedir')}>Pedir um item</button>
        <button className="btn btn-sec" aria-expanded={painel === 'liberar'} onClick={() => abrirPainel('liberar')}>Liberar itens nossos ({jaLiberados.length})</button>
      </div>}

      {painel === 'liberar' && <section className="card form-grande painel" aria-labelledby="h-lib">
        <h2 id="h-lib">O que {ctx.vinculo.ministerio.nome} pode emprestar</h2>
        <p className="muted">Marque os itens. Os outros ministérios veem só nome, etiqueta e categoria.</p>
        <Vincular opcoes={podemSair} marcados={liberados} mudar={setLiberados} vazio="Não há patrimônio neste ministério para liberar."
          resumo={n => n === 1 ? '1 item liberado.' : `${n} itens liberados.`} />
        <div className="acoes"><button className="btn" onClick={() => void salvarLiberados()}>Salvar</button><button className="btn btn-sec" onClick={() => setPainel('')}>Cancelar</button></div>
      </section>}

      {painel === 'pedir' && <section className="card form-grande painel" aria-labelledby="h-cat">
        <h2 id="h-cat">Disponíveis em outros ministérios</h2>
        {catalogo.length === 0 ? <p className="muted">Nenhum ministério liberou itens ainda. Peça para o líder de lá tocar em “Liberar itens nossos”.</p> : <>
          <div className="grade">
            <label>Devolver até (opcional)<CampoData value={prevista} onChange={e => setPrevista(e.target.value)} /></label>
            <label>Mensagem (opcional)<input maxLength={300} placeholder="Para o ensaio de sábado" value={mensagem} onChange={e => setMensagem(e.target.value)} /></label>
          </div>
          <ul className="pedidos">{catalogo.map(i => (
            <li key={i.id}><div><strong>{i.nome}</strong><span className="muted">{[i.ministerio_nome, i.codigo, i.categoria, i.marca].filter(Boolean).join(' · ')}</span></div>
              <button className="btn" onClick={() => void pedir(i)}>Pedir</button></li>))}</ul>
        </>}
      </section>}

      <div className="lados" role="group" aria-label="Pedidos">
        <button aria-pressed={lado === 'recebidos'} onClick={() => setLado('recebidos')}><b>{recebidos.length}</b><span>Pedidos para nós{esperando > 0 && ` · ${esperando} esperando`}</span></button>
        <button aria-pressed={lado === 'feitos'} onClick={() => setLado('feitos')}><b>{feitos.length}</b><span>Nossos pedidos</span></button>
      </div>
      {lista.length === 0 && <div className="card"><p className="muted">{lado === 'recebidos' ? 'Ninguém pediu nada ainda.' : 'Ainda não pedimos nada.'}</p></div>}
      <ul className="pedidos">{lista.map(p => (
        <li key={p.id} className={p.status}>
          <div><strong>{p.equipamento_nome}</strong>
            <span className="muted">{[p.equipamento_codigo, lado === 'recebidos' ? `Pedido de ${p.destino_nome}` : `De ${p.origem_nome}`, p.devolucao_prevista && `devolver até ${dataBR(p.devolucao_prevista)}`, p.mensagem && `“${p.mensagem}”`].filter(Boolean).join(' · ')}</span>
            <span className="selos"><span className={p.status === 'pendente' ? 'selo selo-aviso' : p.status === 'aprovado' ? 'selo selo-info' : 'selo selo-neutro'}>{STATUS[p.status]}</span></span></div>
          {ctx.podeEditar && lado === 'recebidos' && p.status === 'pendente' && <div className="acoes"><button className="btn" onClick={() => void andamento(p, 'aprovado')}>Aprovar e emprestar</button><button className="btn btn-sec" onClick={() => void andamento(p, 'recusado')}>Recusar</button></div>}
          {ctx.podeEditar && lado === 'recebidos' && p.status === 'aprovado' && <div className="acoes"><button className="btn" onClick={() => void andamento(p, 'devolvido')}>Marcar como devolvido</button></div>}
          {ctx.podeEditar && lado === 'feitos' && p.status === 'pendente' && <div className="acoes"><button className="btn btn-sec" onClick={() => void andamento(p, 'cancelado')}>Cancelar pedido</button></div>}
        </li>))}</ul>
    </>
  )
}
