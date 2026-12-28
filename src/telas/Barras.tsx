import { corDe } from '../lib/cores'

/** Gráfico de barras deitadas: nome, barra e valor. */
export function Barras({ linhas }: { linhas: { id?: string; nome: string; peso: number; texto: string }[] }) {
  const maior = Math.max(1, ...linhas.map(l => l.peso))
  return (
    <ul className="grafico">{linhas.map(l => (
      <li key={l.id ?? l.nome}><span>{l.nome}</span>
        <i aria-hidden="true"><b style={{ width: `${Math.max(0, Math.round((l.peso / maior) * 100))}%`, background: corDe(l.nome) }} /></i>
        <strong className="valor">{l.texto}</strong></li>
    ))}</ul>
  )
}
