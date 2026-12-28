import type { Vinculo } from '../lib/tipos'

/** Caixas para colocar a pessoa também em outros ministérios que quem está cadastrando lidera. */
export function TambemEm({ opcoes, marcados, mudar }: { opcoes: Vinculo[]; marcados: string[]; mudar: (ids: string[]) => void }) {
  if (!opcoes.length) return null
  return (
    <fieldset className="tambem-em">
      <legend>Participa também de</legend>
      <div className="chips">{opcoes.map(v => {
        const id = v.ministerio.id, marcado = marcados.includes(id)
        return <button type="button" key={id} className="chip" aria-pressed={marcado} onClick={() => mudar(marcado ? marcados.filter(x => x !== id) : [...marcados, id])}>{v.ministerio.nome}</button>
      })}</div>
    </fieldset>
  )
}
