import { estadoGarantia, SITUACAO, dataBR } from '../lib/formato'
import type { Equipamento } from '../lib/tipos'

export function SeloSituacao({ e }: { e: Equipamento }) {
  const cor = e.situacao === 'disponivel' ? 'ok' : e.situacao === 'em_uso' ? 'info' : e.situacao === 'manutencao' ? 'aviso' : 'neutro'
  return <span className={`selo selo-${cor}`}>{SITUACAO[e.situacao]}</span>
}

export function SeloGarantia({ e }: { e: Equipamento }) {
  const g = estadoGarantia(e.garantia_ate)
  if (g.tipo === 'sem') return null
  if (g.tipo === 'vencida') return <span className="selo selo-perigo">Garantia vencida em {dataBR(e.garantia_ate)}</span>
  if (g.tipo === 'vencendo')
    return <span className="selo selo-aviso">{g.dias === 0 ? 'Garantia vence hoje' : `Garantia vence em ${g.dias} ${g.dias === 1 ? 'dia' : 'dias'}`}</span>
  return <span className="selo selo-neutro">Garantia até {dataBR(e.garantia_ate)}</span>
}
