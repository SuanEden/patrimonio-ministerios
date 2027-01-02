import { useEffect, useState } from 'react'
import { comSinal, entrou, porUltimosMeses, type Lancamento } from '../lib/caixa'
import { urlAssinada } from '../lib/dados'
import { dataBR, moeda } from '../lib/formato'

const sinal = (v: number) => `${v < 0 ? '−' : '+'} ${moeda(Math.abs(v))}`

/** Entrou e saiu nos seis meses até o escolhido: mesma escala, legenda e valores ao passar o mouse. */
export function Grafico({ lista, ate }: { lista: Lancamento[]; ate: string }) {
  const meses = porUltimosMeses(lista, ate, 6)
  const maior = Math.max(1, ...meses.flatMap(m => [m.entrou, m.saiu]))
  const barra = (v: number, classe: string) => <i className={classe} style={{ height: `${v ? Math.max(2, (v / maior) * 100) : 0}%` }} />
  return (
    <figure className="card cx-grafico">
      <figcaption><b>Últimos 6 meses</b><span><i className="cx-entrou" />entrou <i className="cx-saiu" />saiu</span></figcaption>
      <ul>{meses.map(m => {
        const texto = `${m.nome}: entrou ${moeda(m.entrou)}, saiu ${moeda(m.saiu)}`
        return (
          <li key={m.mes} tabIndex={0} aria-label={texto}>
            <span className="cx-dica" aria-hidden="true">{m.nome}<br />+ {moeda(m.entrou)}<br />− {moeda(m.saiu)}</span>
            <span className="cx-barras" aria-hidden="true">{barra(m.entrou, 'cx-entrou')}{barra(m.saiu, 'cx-saiu')}</span>
            <small aria-hidden="true">{m.nome}</small>
          </li>
        )
      })}</ul>
    </figure>
  )
}

interface Props { itens: Lancamento[]; escolhido?: string; escolher: (id: string) => void; desfeito: (id: string) => boolean }

export function Extrato({ itens, escolhido, escolher, desfeito }: Props) {
  if (!itens.length) return <p className="card muted">Nenhum lançamento neste mês.</p>
  return (
    <ul className="card bilhetes cx-extrato">{itens.map(l => (
      <li key={l.id}><button type="button" aria-pressed={escolhido === undefined ? undefined : escolhido === l.id} onClick={() => escolher(l.id)}>
        <span className="bilhete-dia"><b>{l.data.slice(8, 10)}</b><small>{dataBR(l.data).slice(3, 5)}/{l.data.slice(2, 4)}</small></span>
        <span className="bilhete-nome"><b>{l.descricao}</b><small>{[l.categoria ?? (entrou(l) ? 'Entrada' : 'Saída'), l.comprovante && 'com comprovante', desfeito(l.id) && 'desfeito'].filter(Boolean).join(' · ')}</small></span>
        <span className={entrou(l) ? 'valor caixa-mais' : 'valor'}>{sinal(comSinal(l))}</span>
      </button></li>
    ))}</ul>
  )
}

/** O lançamento escolhido, ao lado do extrato. */
export function PainelLancamento({ l, abrir }: { l: Lancamento; abrir: () => void }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let vivo = true
    setUrl('')
    if (l.comprovante) void urlAssinada('documentos', l.comprovante).then(u => { if (vivo && u) setUrl(u) }).catch(() => undefined)
    return () => { vivo = false }
  }, [l.comprovante])
  return (
    <aside className="painel-proximo cx-painel" aria-label={`Lançamento ${l.descricao}`}>
      <div><small>{entrou(l) ? 'Entrada' : 'Saída'} · {dataBR(l.data)}</small><h2>{l.descricao}</h2><strong className="valor">{sinal(comSinal(l))}</strong></div>
      <dl>
        {l.categoria && <div><dt>Categoria</dt><dd>{l.categoria}</dd></div>}
        <div><dt>Registrado por</dt><dd>{l.autor ?? '—'}</dd></div>
        <div><dt>Comprovante</dt><dd>{l.comprovante ? 'anexado' : 'sem'}</dd></div>
      </dl>
      <div className="ag-acoes">
        {url && <a className="principal" href={url} target="_blank" rel="noopener noreferrer">Ver comprovante</a>}
        <button type="button" onClick={abrir}>Abrir ou desfazer</button>
      </div>
    </aside>
  )
}
