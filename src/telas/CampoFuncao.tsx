import { alternarFuncao, separarFuncoes, sugerirFuncoes } from '../lib/funcoes'
import type { Contexto } from '../lib/contexto'

export function CampoFuncao({ ctx, valor, mudar }: { ctx: Contexto; valor: string; mudar: (v: string) => void }) {
  const opcoes = sugerirFuncoes(ctx.vinculo.ministerio.nome, ctx.membros.flatMap(m => separarFuncoes(m.funcao)))
  const marcadas = separarFuncoes(valor)
  return (
    <label>Funções (toque em quantas quiser)
      <input maxLength={300} placeholder="Ou escreva, separando por vírgula" value={valor} onChange={e => mudar(e.target.value)} />
      <span className="sugestoes">{opcoes.map(o => <button type="button" key={o} className="chip" aria-pressed={marcadas.includes(o)} onClick={e => { e.preventDefault(); mudar(alternarFuncao(valor, o)) }}>{o}</button>)}</span>
    </label>
  )
}
