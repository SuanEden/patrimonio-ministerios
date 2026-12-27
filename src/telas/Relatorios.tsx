import { useMemo, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { baixarArquivo, paraCSV } from '../lib/csv'
import { CONSERVACAO, dataBR, estadoGarantia, estadoManutencao, moeda, SITUACAO, TIPO_MOVIMENTACAO } from '../lib/formato'
import { carregarMovimentacoesPeriodo, resumoPor } from '../lib/relatorios'
import { Seletor } from './Seletor'

const hoje = () => new Date().toISOString().slice(0, 10)

export function Relatorios({ ctx }: { ctx: Contexto }) {
  const [dias, setDias] = useState('90')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const sigla = ctx.vinculo.ministerio.sigla.toLowerCase()
  const porCategoria = useMemo(() => resumoPor(ctx.equipamentos, e => e.categoria ?? 'Sem categoria'), [ctx.equipamentos])
  const porLocal = useMemo(() => resumoPor(ctx.equipamentos, e => e.local ?? 'Sem local'), [ctx.equipamentos])
  const total = porCategoria.reduce((s, r) => s + r.valor, 0)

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

  const Tabela = ({ titulo, linhas }: { titulo: string; linhas: { nome: string; itens: number; valor: number }[] }) => (
    <table className="tabela"><caption>{titulo}</caption><thead><tr><th>Nome</th><th>Itens</th><th>Valor</th></tr></thead>
      <tbody>{linhas.map(l => <tr key={l.nome}><td>{l.nome}</td><td>{l.itens}</td><td className="valor">{moeda(l.valor)}</td></tr>)}</tbody></table>
  )

  return (
    <>
      <div className="no-print">
        <h1>Relatórios</h1>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="card form-grande">
          <h2>Planilhas (CSV, abre no Excel e no Google Planilhas)</h2>
          <div className="acoes">
            <button className="btn btn-sec" onClick={inventario} disabled={!ctx.equipamentos.length}>Inventário completo</button>
            <button className="btn btn-sec" onClick={prazos}>Garantias e revisões a vencer</button>
          </div>
          <div className="acoes">
            <label className="com-botao">Movimentações dos últimos
              <Seletor value={dias} onChange={e => setDias(e.target.value)}><option value="30">30 dias</option><option value="90">90 dias</option><option value="365">1 ano</option></Seletor></label>
            <button className="btn btn-sec" disabled={ocupado} onClick={() => void movimentacoes()}>{ocupado ? 'Gerando…' : 'Baixar movimentações'}</button>
          </div>
        </div>
        <div className="acoes"><button className="btn" onClick={() => window.print()}>Imprimir resumo / salvar PDF</button></div>
      </div>
      <article className="resumo-relatorio">
        <h2>Resumo do patrimônio · {ctx.vinculo.ministerio.nome} · {dataBR(hoje())}</h2>
        <p><strong>{ctx.equipamentos.length}</strong> itens cadastrados · valor total <strong className="valor">{moeda(total)}</strong></p>
        <Tabela titulo="Por categoria" linhas={porCategoria} />
        <Tabela titulo="Por local" linhas={porLocal} />
      </article>
    </>
  )
}
