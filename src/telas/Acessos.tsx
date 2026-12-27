import { useCallback, useEffect, useState } from 'react'
import { cliente } from '../lib/dados'
import { SITUACAO } from '../lib/formato'
import { Icone } from '../lib/icones'
import type { Situacao } from '../lib/tipos'

interface Pedido { id: string; nome: string; de_ministerio: string; status: string }
interface Outro { id: string; nome: string; status: 'pendente' | 'liberado' | 'recusado' | null }
interface Item { nome: string; categoria: string | null; situacao: string }

/** Líder: quem pediu para ver os itens deste ministério. */
export function Pedidos({ ministerioId }: { ministerioId: string }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [erro, setErro] = useState('')
  const carregar = useCallback(async () => {
    const { data } = await cliente().from('pedidos_acesso').select('id, nome, de_ministerio, status')
      .eq('ministerio_id', ministerioId).neq('status', 'recusado').order('criado_em')
    setPedidos(Array.isArray(data) ? (data as Pedido[]) : [])
  }, [ministerioId])
  useEffect(() => { void carregar() }, [carregar])

  async function responder(p: string, liberar: boolean) {
    setErro('')
    const { error } = await cliente().rpc('responder_pedido', { p, liberar })
    if (error) setErro('Não foi possível responder. Tente de novo.')
    await carregar()
  }

  if (!pedidos.length) return null
  return (
    <section aria-label="Pedidos de acesso">
      <h2 className="secao-titulo">Pedidos para você</h2>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="lista">{pedidos.map(p => (
        <li key={p.id} className="card membro">
          <div className="linha-corpo"><strong>{p.nome} ({p.de_ministerio})</strong>
            <span className="muted">{p.status === 'liberado' ? 'Já pode ver nome, categoria e situação dos itens' : 'Quer ver os itens do seu ministério'}</span></div>
          <div className="acoes">
            {p.status === 'liberado'
              ? <button className="btn btn-sec" onClick={() => void responder(p.id, false)}>Retirar acesso</button>
              : <><button className="btn" onClick={() => void responder(p.id, true)}>Liberar</button>
                  <button className="btn btn-sec" onClick={() => void responder(p.id, false)}>Agora não</button></>}
          </div>
        </li>
      ))}</ul>
    </section>
  )
}

/** Liderado e líder: os outros ministérios, só com autorização. */
export function OutrosMinisterios() {
  const [outros, setOutros] = useState<Outro[]>([])
  const [aberto, setAberto] = useState<string | null>(null)
  const [itens, setItens] = useState<Item[]>([])
  const [erro, setErro] = useState('')
  const carregar = useCallback(async () => {
    const { data } = await cliente().rpc('outros_ministerios')
    setOutros(Array.isArray(data) ? (data as Outro[]) : [])
  }, [])
  useEffect(() => { void carregar() }, [carregar])

  async function pedir(m: string) {
    setErro('')
    const { error } = await cliente().rpc('pedir_acesso', { m })
    if (error) setErro('Não foi possível enviar o pedido. Tente de novo.')
    await carregar()
  }
  async function ver(m: string) {
    if (aberto === m) return setAberto(null)
    setErro('')
    const { data, error } = await cliente().rpc('itens_liberados', { m })
    if (error) return setErro('Não foi possível abrir. Tente de novo.')
    setItens((data ?? []) as Item[]); setAberto(m)
  }

  if (!outros.length) return null
  return (
    <section aria-label="Outros ministérios">
      <h2 className="secao-titulo">Outros ministérios</h2>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="lista">{outros.map(o => (
        <li key={o.id}>
          <button className="linha" disabled={o.status === 'pendente'} aria-expanded={o.status === 'liberado' ? aberto === o.id : undefined}
            onClick={() => void (o.status === 'liberado' ? ver(o.id) : pedir(o.id))}>
            <span className="icone-caixa"><Icone nome={o.status === 'liberado' ? 'estoque' : 'cadeado'} /></span>
            <span className="linha-corpo"><strong>{o.nome}</strong><span className="muted">{
              o.status === 'liberado' ? 'Liberado · sem valores' : o.status === 'pendente' ? 'Aguardando o líder' : 'Toque para pedir para ver'}</span></span>
            {o.status !== 'liberado' && <span className={`selo ${o.status === 'pendente' ? 'selo-aviso' : 'selo-info'}`}>{o.status === 'pendente' ? 'Enviado' : 'Pedir'}</span>}
          </button>
          {aberto === o.id && <ul className="card itens-liberados">
            {itens.length === 0 && <li className="muted">Sem itens cadastrados.</li>}
            {itens.map((i, n) => <li key={n}><strong>{i.nome}</strong><span className="muted">{[i.categoria, SITUACAO[i.situacao as Situacao] ?? i.situacao].filter(Boolean).join(' · ')}</span></li>)}
          </ul>}
        </li>
      ))}</ul>
    </section>
  )
}
