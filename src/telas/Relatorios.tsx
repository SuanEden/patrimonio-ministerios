import { useMemo, useState } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { baixarArquivo, paraCSV } from '../lib/csv'
import { CONSERVACAO, dataBR, estadoGarantia, estadoManutencao, moeda, SITUACAO, TIPO_MOVIMENTACAO } from '../lib/formato'
import { carregarMovimentacoesPeriodo, resumoPor } from '../lib/relatorios'
import { Seletor } from './Seletor'
import { Grafico } from './Anel'
import { Capa } from './Capa'
import { BarrasFolha, Folha } from './Folha'
import { Barras } from './Barras'
import { Dinheiro, Pessoas } from './RelatorioExtra'
import { coresDistintas } from '../lib/cores'

const hoje = () => new Date().toISOString().slice(0, 10)

export function Relatorios({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const [baixar, setBaixar] = useState(false)
  const [aba, setAba] = useState<'equipamentos' | 'dinheiro' | 'pessoas'>('equipamentos')
  const [dias, setDias] = useState('90')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const sigla = ctx.vinculo.ministerio.sigla.toLowerCase()
  const porCategoria = useMemo(() => resumoPor(ctx.equipamentos, e => e.categoria ?? 'Sem categoria'), [ctx.equipamentos])
  const porLocal = useMemo(() => resumoPor(ctx.equipamentos, e => e.local ?? 'Sem local'), [ctx.equipamentos])
  const cores = coresDistintas(porCategoria.map(r => r.nome))
  const total = porCategoria.reduce((s, r) => s + r.valor, 0)
  const ativos = ctx.equipamentos.filter(e => e.situacao !== 'baixado')
  const bons = ativos.filter(e => e.conservacao === 'novo' || e.conservacao === 'bom').length
  const pedemCuidado = ativos.filter(e => e.situacao === 'manutencao' || e.conservacao === 'regular' || e.conservacao === 'danificado')
  const unidades = porCategoria.reduce((s, r) => s + r.itens, 0)

  function inventario() {
    baixarArquivo(`inventario-${sigla}-${hoje()}.csv`, paraCSV([
      ['Etiqueta', 'Nome', 'Tipo', 'Categoria', 'Marca', 'Modelo', 'Série', 'Situação', 'Conservação', 'Local', 'Quantidade', 'Valor unitário', 'Compra', 'Garantia até'],
      ...ctx.equipamentos.map(e => [e.codigo, e.nome, e.tipo === 'patrimonio' ? 'Patrimônio' : 'Consumível', e.categoria, e.marca, e.modelo, e.numero_serie,
        SITUACAO[e.situacao], CONSERVACAO[e.conservacao], e.local, e.quantidade, e.valor_centavos == null ? '' : (e.valor_centavos / 100).toFixed(2).replace('.', ','), dataBR(e.data_compra) === '—' ? '' : dataBR(e.data_compra), e.garantia_ate ? dataBR(e.garantia_ate) : '']),
    ]))
  }

  function prazos() {
    const linhas = ctx.equipamentos.flatMap(e => {
      const g = estadoGarantia(e.garantia_ate)
      const m = estadoManutencao(e)
      if (!['vencendo', 'vencida'].includes(g.tipo) && !['vencendo', 'vencida'].includes(m.tipo)) return []
      return [[e.codigo, e.nome, g.tipo === 'sem' ? '' : dataBR(e.garantia_ate), g.tipo === 'vencida' ? 'VENCIDA' : g.tipo === 'vencendo' ? `${g.dias} dias` : '',
        m.proxima ? dataBR(m.proxima) : '', m.tipo === 'vencida' ? 'ATRASADA' : m.tipo === 'vencendo' ? `${m.dias} dias` : '']]
    })
    baixarArquivo(`prazos-${sigla}-${hoje()}.csv`, paraCSV([['Etiqueta', 'Nome', 'Garantia até', 'Garantia', 'Próxima revisão', 'Revisão'], ...linhas]))
  }

  async function movimentacoes() {
    setErro(''); setOcupado(true)
    try {
      const lista = await carregarMovimentacoesPeriodo(ctx.vinculo.ministerio.id, Number(dias))
      const eq = new Map(ctx.equipamentos.map(e => [e.id, e]))
      const nome = (id: string | null) => ctx.membros.find(m => m.id === id)?.nome ?? ''
      const quem = (u: string | null) => ctx.membros.find(m => m.user_id === u)?.nome ?? ''
      baixarArquivo(`movimentacoes-${sigla}-${hoje()}.csv`, paraCSV([
        ['Data', 'Tipo', 'Etiqueta', 'Equipamento', 'Quantidade', 'Com', 'Registrado por', 'Observação'],
        ...lista.map(m => [new Date(m.criado_em).toLocaleString('pt-BR'), TIPO_MOVIMENTACAO[m.tipo], eq.get(m.equipamento_id)?.codigo, eq.get(m.equipamento_id)?.nome, m.quantidade, nome(m.membro_id), quem(m.criado_por), m.motivo]),
      ]))
    } catch { setErro('Não foi possível carregar as movimentações.') }
    setOcupado(false)
  }

  // Tocar no nome abre o Estoque já filtrado. "Sem categoria" e "Sem local" não têm filtro.
  const verNoEstoque = (campo: 'categoria' | 'local', nome: string) => ctx.equipamentos.some(e => e[campo] === nome) ? () => abrir({ t: 'lista', [campo]: nome }) : undefined

  const Tabela = ({ titulo, campo, linhas }: { titulo: string; campo: 'categoria' | 'local'; linhas: { nome: string; itens: number; valor: number }[] }) => (
    <table className="tabela"><caption>{titulo}</caption><thead><tr><th>Nome</th><th>Unidades</th><th>Valor</th></tr></thead>
      <tbody>{linhas.map(l => <tr key={l.nome}><td>{verNoEstoque(campo, l.nome) ? <button type="button" className="ver-filtrado" onClick={verNoEstoque(campo, l.nome)}>{l.nome} ›</button> : l.nome}</td><td>{l.itens}</td><td className="valor">{moeda(l.valor)}</td></tr>)}</tbody></table>
  )

  return (
    <>
      <div className="no-print">
        <div className="relatorio-topo">
          <h1>Relatórios</h1>
          <button className="btn" aria-expanded={baixar} onClick={() => setBaixar(x => !x)}>Baixar</button>
        </div>
        {baixar && <div className="card form-grande baixar" role="group" aria-label="Baixar">
          <div className="acoes"><button className="btn" onClick={() => { setBaixar(false); setTimeout(() => window.print(), 50) }}>Salvar em PDF</button></div>
          {aba === 'equipamentos' && <>
            <p className="muted">Planilhas (CSV, abrem no Excel e no Google Planilhas)</p>
            <div className="acoes">
              <button className="btn btn-sec" onClick={inventario} disabled={!ctx.equipamentos.length}>Inventário completo</button>
              <button className="btn btn-sec" onClick={prazos}>Garantias e revisões a vencer</button>
            </div>
            <div className="acoes">
              <label className="com-botao">Movimentações dos últimos
                <Seletor value={dias} onChange={e => setDias(e.target.value)}><option value="30">30 dias</option><option value="90">90 dias</option><option value="365">1 ano</option></Seletor></label>
              <button className="btn btn-sec" disabled={ocupado} onClick={() => void movimentacoes()}>{ocupado ? 'Gerando…' : 'Baixar movimentações'}</button>
            </div>
          </>}
        </div>}
        <div className="chips" role="group" aria-label="Relatório de">{([['equipamentos', 'Equipamentos'], ...(ctx.ehAdmin ? [['dinheiro', 'Dinheiro']] as const : []), ['pessoas', 'Membros']] as const).map(([k, r]) => <button key={k} className="chip" aria-pressed={aba === k} onClick={() => setAba(k)}>{r}</button>)}</div>
        {erro && <p className="erro" role="alert">{erro}</p>}
      </div>
      {aba === 'dinheiro' && ctx.ehAdmin && <Dinheiro ctx={ctx} />}
      {aba === 'pessoas' && <Pessoas ctx={ctx} />}
      {aba === 'equipamentos' && <article className="resumo-relatorio no-print">
        <Capa titulo="Relatório do patrimônio" ministerio={ctx.vinculo.ministerio.nome} />
        <div className="pdf-numeros">
          <div><small>Itens</small><b>{ctx.equipamentos.length}</b><small>{porLocal.reduce((s, r) => s + r.itens, 0)} unidades</small></div>
          <div><small>Valor total</small><b className="valor">{moeda(total)}</b></div>
          <div><small>Bom estado</small><b>{bons}</b></div>
          <div><small>Precisa de cuidado</small><b>{pedemCuidado.length}</b></div>
        </div>
        {ativos.length > 0 && <>
          <h3>Itens por categoria</h3>
          <Grafico fatias={porCategoria.map((r, i) => ({ cor: cores[i], peso: r.itens, nome: r.nome, texto: `${r.itens} un.` }))} numero={String(porCategoria.reduce((s, r) => s + r.itens, 0))} legenda="unidades" />
          <h3>Valor por local</h3>
          <Barras linhas={porLocal.map(r => ({ nome: r.nome, peso: r.valor, texto: moeda(r.valor), aoTocar: verNoEstoque('local', r.nome) }))} />
        </>}
        <Tabela titulo="Por categoria" campo="categoria" linhas={porCategoria} />
        <Tabela titulo="Por local" campo="local" linhas={porLocal} />
      </article>}
      {aba === 'equipamentos' && <Folha sub={`Ministério ${ctx.vinculo.ministerio.nome}`} titulo="Relatório do patrimônio"
        numeros={[['Valor total', moeda(total)], ['Itens', ctx.equipamentos.length, `${unidades} unidades`], ['Bom estado', bons], ['Precisa de cuidado', pedemCuidado.length]]}>
        {pedemCuidado.length > 0 && <section>
          <h2>Precisa de cuidado</h2>
          <table>
            <thead><tr><th>Item</th><th>Etiqueta</th><th>Local</th><th className="n">Situação</th></tr></thead>
            <tbody>{pedemCuidado.map(e => <tr key={e.id}><td>{e.nome}</td><td>{e.codigo ?? '—'}</td><td>{e.local ?? '—'}</td>
              <td className="n">{e.situacao === 'manutencao' ? <span className="tag media">Em manutenção</span> : <span className="tag alta">Conservação: {CONSERVACAO[e.conservacao].toLocaleLowerCase('pt-BR')}</span>}</td></tr>)}</tbody>
          </table>
        </section>}
        <section>
          <h2>Por categoria</h2>
          <table>
            <thead><tr><th>Categoria</th><th className="n">Unidades</th><th className="n">Valor</th></tr></thead>
            <tbody>{porCategoria.map(l => <tr key={l.nome}><td>{l.nome}</td><td className="n">{l.itens}</td><td className="n">{moeda(l.valor)}</td></tr>)}
              <tr className="soma"><th>Total</th><th className="n">{unidades}</th><th className="n">{moeda(total)}</th></tr></tbody>
          </table>
        </section>
        {porLocal.length > 0 && <section>
          <h2>Valor por local</h2>
          <BarrasFolha linhas={porLocal.map(l => ({ nome: l.nome, peso: l.valor, texto: moeda(l.valor) }))} />
        </section>}
      </Folha>}
    </>
  )
}
