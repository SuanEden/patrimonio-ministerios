import type { ReactNode } from 'react'
import { Icone, type NomeIcone } from '../lib/icones'

/** Seção fechada até a pessoa querer: deixa a tela curta. */
export function Recolher({ titulo, icone, children }: { titulo: string; icone: NomeIcone; children: ReactNode }) {
  return (
    <details className="card recolher">
      <summary><span className="icone-caixa"><Icone nome={icone} tamanho={19} /></span><strong>{titulo}</strong><Icone nome="abrir" tamanho={18} /></summary>
      {children}
    </details>
  )
}
