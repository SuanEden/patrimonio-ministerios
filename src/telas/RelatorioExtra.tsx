import { useEffect, useState } from 'react'
import { entrou, gastosPorCategoria, totais, valendo, type Lancamento } from '../lib/caixa'
import type { Contexto } from '../lib/contexto'
import { coresDistintas } from '../lib/cores'
import { carregarEventos, cliente } from '../lib/dados'
import { participacao, type Evento } from '../lib/escalas'
import { dataBR, moeda } from '../lib/formato'
import { Grafico } from './Anel'
import { Capa } from './Capa'
import { BarrasFolha, Folha } from './Folha'
import { Barras } from './Barras'

const PERIODOS = [[30, '30 dias'], [90, '3 meses'], [365, 'Ano']] as const
const desde = (dias: number) => new Date(Date.now() - dias * 864e5).toLocaleDateString('en-CA')

function Periodo({ dias, mudar }: { dias: number; mudar: (d: number) => void }) {
  return <div className="chips no-print" role="group" aria-label="Período">{PERIODOS.map(([d, r]) => <button key={d} className="chip" aria-pressed={dias === d} onClick={() => mudar(d)}>{r}</button>)}</div>
}

export function Dinheiro({ ctx }: { ctx: Contexto }) {
  const [lista, setLista] = useState<Lancamento[] | null>(null)
  const [saldo, setSaldo] = useState(0)
  const [erro, setErro] = useState('')
  const [dias, setDias] = useState(90)
  const m = ctx.vinculo.ministerio

  useEffect(() => {
    void (async () => {
      const [l, s] = await Promise.all([
        cliente().from('caixa_lancamentos').select('id, tipo, valor_centavos, descricao, categoria, data, comprovante, estorno_de, autor, criado_em').eq('ministerio_id', m.id).order('data', { ascending: false }).limit(1000),
        cliente().rpc('caixa_saldos'),
      ])
      if (l.error || s.error) return setErro('Não foi possível carregar o caixa.')
      setLista(l.data as Lancamento[])
      setSaldo(Number((s.data as { ministerio_id: string; saldo: number }[]).find(x => x.ministerio_id === m.id)?.saldo ?? 0))
    })()
  }, [m.id])

  if (!lista) return erro ? <p className="erro" role="alert">{erro}</p> : <p className="muted" role="status">Carregando…</p>
  const periodo = lista.filter(l => l.data >= desde(dias))
  const t = totais(periodo)
  const categorias = gastosPorCategoria(periodo)
  const validos = valendo(periodo)
  const nomePeriodo = PERIODOS.find(([d]) => d === dias)![1]
  const tabela = (titulo: string, linhas: Lancamento[], soma: number) => linhas.length > 0 && <section>
    <h2>{titulo}</h2>
    <table>
      <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th className="n">Valor</th></tr></thead>
      <tbody>{linhas.map(l => <tr key={l.id}><td>{dataBR(l.data)}</td><td>{l.descricao}</td><td>{l.categoria ?? '—'}</td><td className="n">{moeda(l.valor_centavos)}</td></tr>)}
        <tr className="soma"><th colSpan={3}>Total</th><th className="n">{moeda(soma)}</th></tr></tbody>
    </table>
  </section>

  return (
    <>
      <Periodo dias={dias} mudar={setDias} />
      <article className="resumo-relatorio no-print">
        <Capa titulo="Relatório do dinheiro" ministerio={m.nome} />
        <div className="pdf-numeros"><div><small>Entrou</small><b>{moeda(t.entrou)}</b></div><div><small>Saiu</small><b>{moeda(t.saiu)}</b></div><div><small>Em caixa hoje</small><b>{moeda(saldo)}</b></div></div>
        {categorias.length === 0 ? <p className="muted">Nenhum gasto no período.</p> : <>
          <div className="caixa-anel"><Grafico fatias={categorias.map((c, i) => ({ cor: coresDistintas(categorias.map(x => x.nome))[i], peso: c.total, nome: c.nome, texto: moeda(c.total) }))} numero={moeda(t.saiu)} legenda="saiu" /></div>
        </>}
      </article>
      <Folha sub={`Ministério ${m.nome}`} titulo="Relatório do dinheiro" canto={['Período', nomePeriodo]}
        numeros={[['Em caixa hoje', moeda(saldo)], ['Entrou', <span className="mais">{moeda(t.entrou)}</span>], ['Saiu', <span className="menos">{moeda(t.saiu)}</span>], ['Saldo do período', moeda(t.entrou - t.saiu)]]}>
        {validos.length === 0 && <section><p>Nenhum lançamento no período.</p></section>}
        {tabela('Entradas', validos.filter(entrou), t.entrou)}
        {tabela('Gastos', validos.filter(l => !entrou(l)), t.saiu)}
        {categorias.length > 0 && <section className="junto">
          <h2>Para onde foi o dinheiro</h2>
          <BarrasFolha linhas={categorias.map(c => ({ nome: c.nome, peso: c.total, texto: `${moeda(c.total)} · ${Math.round((c.total / t.saiu) * 100)}%` }))} />
        </section>}
      </Folha>
    </>
  )
}

export function Pessoas({ ctx }: { ctx: Contexto }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [erro, setErro] = useState('')
  const [dias, setDias] = useState(90)
  const m = ctx.vinculo.ministerio

  useEffect(() => { carregarEventos(m.id).then(setEventos, () => setErro('Não foi possível carregar as escalas.')) }, [m.id])

  if (!eventos) return erro ? <p className="erro" role="alert">{erro}</p> : <p className="muted" role="status">Carregando…</p>
  const ativos = ctx.membros.filter(x => x.ativo)
  const p = participacao(eventos, ativos.map(x => x.id), dias)
  const nome = (id: string) => ativos.find(x => x.id === id)?.nome ?? ''
  const parados = p.linhas.filter(l => l.vezes === 0).map(l => nome(l.membro_id))
  // Último evento em que a pessoa serviu, para mostrar a função e a data.
  const ultima = (id: string) => eventos.filter(e => new Date(e.inicio) <= new Date() && e.escalas.some(s => s.membro_id === id)).sort((a, b) => b.inicio.localeCompare(a.inicio))[0]

  return (
    <>
      <Periodo dias={dias} mudar={setDias} />
      <article className="resumo-relatorio no-print">
        <Capa titulo="Relatório de participação" ministerio={m.nome} />
        <div className="pdf-numeros"><div><small>Eventos</small><b>{p.eventos}</b></div><div><small>Membros</small><b>{ativos.length}</b></div><div><small>Sem servir</small><b>{p.semServir}</b></div></div>
        <Barras linhas={p.linhas.map(l => ({ id: l.membro_id, nome: nome(l.membro_id), peso: l.vezes, texto: `${l.vezes}×` }))} />
        {p.eventos > 0 && parados.length > 0 && <p className="aviso">Ainda não serviram no período: <strong>{parados.join(', ')}</strong>.</p>}
      </article>
      <Folha sub={`Ministério ${m.nome}`} titulo="Relatório de participação" canto={['Período', PERIODOS.find(([d]) => d === dias)![1]]}
        numeros={[['Eventos', p.eventos], ['Membros', ativos.length], ['Serviram', ativos.length - p.semServir], ['Sem servir', p.semServir]]}>
        <section>
          <h2>Quem serviu</h2>
          <table>
            <thead><tr><th>Membro</th><th>Função</th><th>Última vez</th><th className="n">Vezes</th></tr></thead>
            <tbody>{p.linhas.map(l => { const u = ultima(l.membro_id); return <tr key={l.membro_id}>
              <td>{nome(l.membro_id)}</td>
              <td>{u?.escalas.filter(s => s.membro_id === l.membro_id).map(s => s.funcao).join(', ') || '—'}</td>
              <td>{l.vezes === 0 && p.eventos > 0 ? <span className="tag media">Não serviu no período</span> : u ? new Date(u.inicio).toLocaleDateString('pt-BR') : '—'}</td>
              <td className="n">{l.vezes}</td></tr> })}</tbody>
          </table>
        </section>
        {p.linhas.length > 0 && <section>
          <h2>Participação</h2>
          <BarrasFolha linhas={p.linhas.map(l => ({ id: l.membro_id, nome: nome(l.membro_id), peso: l.vezes, texto: `${l.vezes}×` }))} />
        </section>}
      </Folha>
    </>
  )
}
