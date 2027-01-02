import type { Equipamento } from '../lib/tipos'
import { iconeDe } from '../lib/aparencia'
import { corDe } from '../lib/cores'
import { estadoGarantia, estadoManutencao, estoqueBaixo, moeda, rotuloSituacao } from '../lib/formato'
import { Icone } from '../lib/icones'
import { onde } from '../lib/ligados'
import { valorDe } from '../lib/totais'

const situacaoDe = (e: Equipamento) => e.tipo === 'consumivel' ? `${e.quantidade} un.${estoqueBaixo(e) ? ' · repor' : ''}` : rotuloSituacao(e)
const pedeAtencao = (e: Equipamento) => e.situacao === 'manutencao' || estoqueBaixo(e) || estadoManutencao(e).tipo === 'vencida'

function Imagem({ e, url, tamanho }: { e: Equipamento; url?: string; tamanho: number }) {
  return (
    <span className="pt-foto" style={url ? undefined : { background: corDe(e.categoria ?? e.nome) }} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <Icone nome={iconeDe(e.categoria, e.tipo)} tamanho={tamanho} />}
    </span>
  )
}

/** Itens em cartões, com a foto (ou o ícone da categoria) em destaque. */
export function Cartoes({ itens, fotos, escolhido, escolher }: { itens: Equipamento[]; fotos: Map<string, string>; escolhido?: string; escolher: (id: string) => void }) {
  return (
    <ul className="pt-cartoes">
      {itens.map(e => (
        <li key={e.id}><button type="button" className="card" aria-pressed={e.id === escolhido} onClick={() => escolher(e.id)}>
          <Imagem e={e} url={fotos.get(e.foto_path ?? '')} tamanho={34} />
          <strong>{e.nome}</strong>
          <small className="muted">{onde(e) || 'Sem local'}</small>
          <em className={pedeAtencao(e) ? 'atencao' : undefined}>{situacaoDe(e)}</em>
        </button></li>
      ))}
    </ul>
  )
}

interface Props { e: Equipamento; foto?: string; abrir: () => void; movimentar?: () => void; trocarUso?: () => void }

/** O item escolhido, ao lado dos cartões ou da lista. */
export function PainelItem({ e, foto, abrir, movimentar, trocarUso }: Props) {
  const manutencao = estadoManutencao(e)
  const garantia = estadoGarantia(e.garantia_ate)
  const linhas: [string, string][] = [
    ['Situação', situacaoDe(e)],
    ['Onde está', onde(e) || 'Sem local'],
    ...(e.valor_centavos != null ? [['Valor', moeda(valorDe(e))] as [string, string]] : []),
    ...(manutencao.tipo === 'vencida' ? [['Manutenção', 'atrasada'] as [string, string]] : []),
    ...(garantia.tipo === 'vencendo' || garantia.tipo === 'vencida' ? [['Garantia', garantia.tipo] as [string, string]] : []),
  ]
  return (
    <aside className="painel-proximo pt-painel" aria-label={`Item ${e.nome}`}>
      <Imagem e={e} url={foto} tamanho={52} />
      <div><h2>{e.nome}</h2><small>{[e.codigo ?? 'Sem etiqueta', e.categoria].filter(Boolean).join(' · ')}</small></div>
      <dl>{linhas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="ag-acoes">
        <button type="button" className="principal" onClick={abrir}>Abrir item</button>
        {movimentar && <button type="button" onClick={movimentar}>Movimentar ou emprestar</button>}
        {trocarUso && <button type="button" onClick={trocarUso}>{e.no_uso ? 'Marcar como guardado' : 'Marcar em uso'}</button>}
      </div>
    </aside>
  )
}
