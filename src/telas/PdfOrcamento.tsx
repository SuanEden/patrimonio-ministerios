import { dataBR, moeda } from '../lib/formato'
import { emGrupos, PRIORIDADE, STATUS_ORCAMENTO, subtotal, totais, type ItemOrcamento, type Orcamento } from '../lib/orcamento'
import { Assinaturas } from './Capa'
import { MarcaIgreja } from './MarcaIgreja'

/** Folha do orçamento: só aparece na impressão / "Salvar como PDF". */
export function PdfOrcamento({ o, itens, ministerio, responsavel, equipe, emCaixa, partes }: {
  o: Orcamento; itens: ItemOrcamento[]; ministerio: string; responsavel?: string; equipe: string[]; emCaixa: number | null
  partes: { nome: string; peso: number }[]
}) {
  const t = totais(itens)
  const compras = itens.filter(i => i.origem !== 'estoque')
  const doEstoque = itens.filter(i => i.origem === 'estoque')
  const grupos = emGrupos(compras)
  const soma = partes.reduce((s, p) => s + p.peso, 0)
  const falta = emCaixa === null ? 0 : Math.max(0, t.faltaComprar - emCaixa)
  const detalhe = (i: ItemOrcamento) => [i.motivo, i.observacao && `Obs.: ${i.observacao}`].filter(Boolean).join(' · ')
  return (
    <article className="so-impressao pdf-orc">
      <header>
        <div><MarcaIgreja /><small>Orçamento · Ministério {ministerio}</small><h1>{o.nome}</h1></div>
        <div className="emitido"><small>Emitido em</small><b>{new Date().toLocaleDateString('pt-BR')}</b></div>
      </header>
      <dl className="meta">
        {o.data_projeto && <div><dt>Data do evento</dt><dd>{dataBR(o.data_projeto)}</dd></div>}
        <div><dt>Situação</dt><dd>{STATUS_ORCAMENTO[o.status]}</dd></div>
        {responsavel && <div><dt>Responsável</dt><dd>{responsavel}</dd></div>}
      </dl>
      <div className="orc-valores">
        <div className="total"><small>Total do projeto</small><b>{moeda(t.total)}</b></div>
        <div><small>Já comprado</small><b>{moeda(t.pago)}</b></div>
        <div><small>Falta comprar</small><b>{moeda(t.faltaComprar)}</b></div>
        {emCaixa !== null && <div><small>Em caixa</small><b>{moeda(emCaixa)}</b>
          {t.faltaComprar > 0 && <em className={falta ? 'falta' : 'da'}>{falta ? `Faltam ${moeda(falta)}` : 'Dá para comprar o que falta'}</em>}</div>}
      </div>
      {o.justificativa && <section><h2>Por que este projeto</h2><p>{o.justificativa}</p></section>}
      {compras.length > 0 && <section>
        <h2>O que vamos comprar</h2>
        <table>
          <thead><tr><th>Item</th><th>Prioridade</th><th className="n">Qtd</th><th className="n">Unitário</th><th className="n">Subtotal</th></tr></thead>
          {grupos.map(g => <tbody key={g.grupo}>
            {(g.grupo || grupos.length > 1) && <tr className="orc-pasta"><th colSpan={4}>{g.grupo || 'Sem pasta'}</th><th className="n">{moeda(g.total)}</th></tr>}
            {g.itens.map(i => <tr key={i.id}>
              <td>{i.descricao}
                {detalhe(i) && <div className="obs">{detalhe(i)}</div>}
                {(i.link || i.link_similar) && <div className="obs">{i.link && <a href={i.link}>Onde comprar</a>}{i.link && i.link_similar && ' · '}{i.link_similar && <a href={i.link_similar}>Parecido</a>}</div>}</td>
              <td><span className={`tag ${i.comprado ? 'comprado' : i.prioridade}`}>{i.comprado ? 'Comprado' : PRIORIDADE[i.prioridade]}</span></td>
              <td className="n">{i.quantidade}</td><td className="n">{moeda(i.valor_unit_centavos)}</td><td className="n">{moeda(subtotal(i))}</td>
            </tr>)}
          </tbody>)}
          <tbody><tr className="soma"><th colSpan={4}>Total</th><th className="n">{moeda(t.total)}</th></tr></tbody>
        </table>
      </section>}
      {doEstoque.length > 0 && <section>
        <h2>Já temos no estoque <span>(não entra no total)</span></h2>
        <table><tbody>{doEstoque.map(i => <tr key={i.id}>
          <td>{i.descricao}{detalhe(i) && <div className="obs">{detalhe(i)}</div>}</td>
          <td className="n">{i.quantidade} × {moeda(i.valor_unit_centavos)}</td>
        </tr>)}</tbody></table>
      </section>}
      {partes.length > 1 && soma > 0 && <section className="junto">
        <h2>Para onde vai o dinheiro</h2>
        {partes.map(p => { const pct = Math.round((p.peso / soma) * 100); return (
          <div key={p.nome} className="barra-orc"><span>{p.nome}</span><i><b style={{ width: `${pct}%` }} /></i><span><strong>{moeda(p.peso)}</strong> · {pct}%</span></div>
        ) })}
      </section>}
      {(equipe.length > 0 || o.observacoes) && <section className="junto">
        <h2>Equipe e observações</h2>
        {equipe.length > 0 && <p><strong>Equipe:</strong> {equipe.join(', ')}</p>}
        {o.observacoes && <p>{o.observacoes}</p>}
      </section>}
      <Assinaturas />
      <p className="rodape">Preços estimados, sem frete.</p>
    </article>
  )
}
