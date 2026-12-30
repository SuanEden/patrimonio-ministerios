import type { ReactNode } from 'react'
import { Assinaturas } from './Capa'
import { CabecalhoFolha, RodapeFolha } from './CabecalhoFolha'

/** Folha A4 dos relatórios: só aparece na impressão / "Salvar como PDF". O primeiro número sai em destaque. */
export function Folha({ sub, titulo, canto = ['Emitido em', new Date().toLocaleDateString('pt-BR')], numeros, assina, children }: {
  sub: string; titulo: string; canto?: [string, string]; numeros: [string, ReactNode, string?][]; assina?: string; children: ReactNode
}) {
  return (
    <article className="so-impressao pdf-orc">
      <CabecalhoFolha sub={sub} titulo={titulo} canto={canto} />
      <div className="orc-valores folha-valores">
        {numeros.map(([r, v, nota], i) => <div key={r} className={i === 0 ? 'total' : undefined}><small>{r}</small><b>{v}</b>{nota && <em>{nota}</em>}</div>)}
      </div>
      {children}
      <Assinaturas primeira={assina} />
      <RodapeFolha />
    </article>
  )
}

export function BarrasFolha({ linhas }: { linhas: { id?: string; nome: string; peso: number; texto: string }[] }) {
  const maior = Math.max(1, ...linhas.map(l => l.peso))
  return <>{linhas.map(l => (
    <div key={l.id ?? l.nome} className="barra-orc"><span>{l.nome}</span><i><b style={{ width: `${Math.max(0, Math.round((l.peso / maior) * 100))}%` }} /></i><span><strong>{l.texto}</strong></span></div>
  ))}</>
}
