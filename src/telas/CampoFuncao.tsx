import { sugerirFuncoes } from '../lib/funcoes'
import type { Contexto } from '../lib/contexto'

export function CampoFuncao({ ctx, valor, mudar }: { ctx: Contexto; valor: string; mudar: (v: string) => void }) {
  const opcoes = sugerirFuncoes(ctx.vinculo.ministerio.nome, ctx.membros.map(m => m.funcao))
  return (
    <label>Função (toque ou escreva uma nova)
      <input maxLength={60} value={valor} onChange={e => mudar(e.target.value)} />
      <span className="sugestoes">{opcoes.map(o => <button type="button" key={o} className="chip" aria-pressed={valor === o} onClick={e => { e.preventDefault(); mudar(valor === o ? '' : o) }}>{o}</button>)}</span>
    </label>
  )
}
