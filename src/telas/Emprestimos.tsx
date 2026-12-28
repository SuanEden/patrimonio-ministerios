import { useCallback, useEffect, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { dataBR } from '../lib/formato'
import type { ItemCatalogo, PedidoEmprestimo } from '../lib/tipos'
import { CampoData } from './Data'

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
  return (
    <>
      <h1>Empréstimos entre ministérios</h1>
      <p className="muted">Aqui um ministério pede um item de outro. Só dá para pedir quando outro ministério tem algum item marcado como "Pode ser emprestado". Para entregar um item a uma pessoa, abra o item no estoque e use a retirada.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}
      <section className="card" aria-labelledby="h-rec">
        <h2 id="h-rec">Pedidos para o nosso ministério ({recebidos.length})</h2>
        {recebidos.length === 0 && <p className="muted">Nenhum pedido. Para liberar um equipamento, abra o item no Estoque e marque “Pode ser emprestado a outros ministérios”.</p>}
        <ul className="lista">{recebidos.map(p => (
          <li key={p.id} className="card membro">
            <div className="linha-corpo"><strong>{p.equipamento_codigo ? `${p.equipamento_codigo} · ` : ''}{p.equipamento_nome}</strong>
              <span className="muted">Pedido de {p.destino_nome}{p.devolucao_prevista ? ` · devolver até ${dataBR(p.devolucao_prevista)}` : ''}{p.mensagem ? ` · “${p.mensagem}”` : ''}</span>
              <span className="selos"><span className="selo selo-neutro">{STATUS[p.status]}</span></span></div>
            {ctx.podeEditar && p.status === 'pendente' && <div className="acoes"><button className="btn" onClick={() => void andamento(p, 'aprovado')}>Aprovar e emprestar</button><button className="btn btn-sec" onClick={() => void andamento(p, 'recusado')}>Recusar</button></div>}
            {ctx.podeEditar && p.status === 'aprovado' && <div className="acoes"><button className="btn" onClick={() => void andamento(p, 'devolvido')}>Marcar como devolvido</button></div>}
          </li>))}</ul>
      </section>
      <section className="card" aria-labelledby="h-meus">
        <h2 id="h-meus">Nossos pedidos ({feitos.length})</h2>
        {feitos.length === 0 && <p className="muted">Nenhum pedido feito.</p>}
        <ul className="lista">{feitos.map(p => (
          <li key={p.id} className="card membro">
            <div className="linha-corpo"><strong>{p.equipamento_codigo ? `${p.equipamento_codigo} · ` : ''}{p.equipamento_nome}</strong>
              <span className="muted">De {p.origem_nome}{p.devolucao_prevista ? ` · devolver até ${dataBR(p.devolucao_prevista)}` : ''}</span>
              <span className="selos"><span className="selo selo-neutro">{STATUS[p.status]}</span></span></div>
            {ctx.podeEditar && p.status === 'pendente' && <div className="acoes"><button className="btn btn-sec" onClick={() => void andamento(p, 'cancelado')}>Cancelar pedido</button></div>}
          </li>))}</ul>
      </section>
      {ctx.podeEditar && (
        <section className="card form-grande" aria-labelledby="h-cat">
          <h2 id="h-cat">Disponíveis em outros ministérios</h2>
          <div className="grade">
            <label>Devolver até (opcional)<CampoData value={prevista} onChange={e => setPrevista(e.target.value)} /></label>
            <label>Mensagem (opcional)<input maxLength={300} placeholder="Para o ensaio de sábado" value={mensagem} onChange={e => setMensagem(e.target.value)} /></label>
          </div>
          {catalogo.length === 0 && <p className="muted">Nenhum equipamento liberado por outros ministérios no momento. Só aparece quando você participa de mais de um ministério ou outro ministério compartilha com o seu.</p>}
          <ul className="lista">{catalogo.map(i => (
            <li key={i.id} className="doc"><div className="linha-corpo"><strong>{i.codigo ? `${i.codigo} · ` : ''}{i.nome}</strong>
              <span className="muted">{i.ministerio_nome}{i.categoria ? ` · ${i.categoria}` : ''}{i.marca ? ` · ${i.marca}` : ''}</span></div>
              <button className="btn" onClick={() => void pedir(i)}>Pedir</button></li>))}</ul>
        </section>
      )}
    </>
  )
}
