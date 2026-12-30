import { useState } from 'react'
import { estoqueBaixo, moeda } from '../lib/formato'
import type { Equipamento } from '../lib/tipos'
import { recentes } from '../lib/efeitos'
import { onde } from '../lib/ligados'
import { Icone } from '../lib/icones'
import { SeloGarantia, SeloSituacao } from './Selos'
import { useMiniaturas } from '../lib/miniaturas'
import { Miniatura } from './Miniatura'

type Coluna = 'nome' | 'codigo' | 'categoria' | 'local' | 'valor_centavos'
const COLUNAS: [Coluna, string][] = [['nome', 'Item'], ['codigo', 'Etiqueta'], ['categoria', 'Categoria'], ['local', 'Local'], ['valor_centavos', 'Valor']]

/** Estoque em tabela, com ordenação por coluna (computador). */
export function Tabela({ itens, trocarUso, semTroca, dentro, aberto, alternar, aoAbrir }: { trocarUso: (e: Equipamento) => (() => void) | undefined; semTroca: (e: Equipamento) => void; itens: Equipamento[]; dentro: (id: string) => Equipamento[]; aberto: (id: string) => boolean; alternar: (id: string) => void; aoAbrir: (id: string) => void }) {
  const [ordem, setOrdem] = useState<{ por: Coluna; sobe: boolean }>({ por: 'nome', sobe: true })
  const ordenados = [...itens].sort((a, b) => {
    const x = a[ordem.por] ?? '', y = b[ordem.por] ?? ''
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true })
    return ordem.sobe ? r : -r
  })
  const fotos = useMiniaturas(itens.flatMap(e => [e, ...dentro(e.id)]).map(e => e.foto_path))
  const linha = (e: Equipamento, filhos: number, ligado: boolean) => (
    <tr key={e.id} className={[recentes.has(e.id) && 'novo', ligado && 'ligado'].filter(Boolean).join(' ') || undefined} onClick={() => aoAbrir(e.id)}>
      <td><div className="celula-item"><Miniatura e={e} url={fotos.get(e.foto_path ?? '')} /><div><button onClick={ev => { ev.stopPropagation(); aoAbrir(e.id) }}>{e.nome}</button>{e.marca && <span className="muted">{e.marca}</span>}
        {filhos > 0 && <button className="abre-dentro" aria-expanded={aberto(e.id)} onClick={ev => { ev.stopPropagation(); alternar(e.id) }}><Icone nome="abrir" tamanho={16} />{filhos === 1 ? '1 vinculado' : `${filhos} vinculados`}</button>}</div></div></td>
      <td>{e.codigo ?? `${e.quantidade} un.`}</td>
      <td>{e.categoria ?? '—'}</td>
      <td>{e.local || e.ponto ? onde(e) : '—'}</td>
      <td className="valor">{moeda(e.valor_centavos)}</td>
      <td onClick={ev => { ev.stopPropagation(); (trocarUso(e) ?? (() => semTroca(e)))() }}><span className="selos">{trocarUso(e) ? <button className="troca-uso" title="Toque para trocar" onClick={ev => { ev.stopPropagation(); trocarUso(e)!() }}><SeloSituacao e={e} /></button> : <SeloSituacao e={e} />}<SeloGarantia e={e} />{estoqueBaixo(e) && <span className="selo selo-aviso">Estoque baixo</span>}</span></td>
    </tr>
  )
  return (
    <div className="card tabela-caixa">
      <table className="grade-itens">
        <thead><tr>
          {COLUNAS.map(([c, r]) => (
            <th key={c} aria-sort={ordem.por === c ? (ordem.sobe ? 'ascending' : 'descending') : undefined}>
              <button onClick={() => setOrdem({ por: c, sobe: ordem.por === c ? !ordem.sobe : true })}>{r}{ordem.por === c ? (ordem.sobe ? ' ↑' : ' ↓') : ''}</button>
            </th>
          ))}
          <th>Situação</th>
        </tr></thead>
        <tbody>{ordenados.flatMap(e => {
          const filhos = dentro(e.id)
          return [linha(e, filhos.length, false), ...(aberto(e.id) ? filhos.map(f => linha(f, 0, true)) : [])]
        })}</tbody>
      </table>
    </div>
  )
}
