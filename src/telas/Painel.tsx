import type { Contexto, Vista } from '../lib/contexto'
import { dataBR, emAtraso } from '../lib/formato'
import { corDe } from '../lib/cores'
import { iniciais, quemEstaCom } from '../lib/comQuem'
import { onde } from '../lib/ligados'

/** Quem está com o quê, e o que está em uso agora. */
export function Painel({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const pessoas = quemEstaCom(ctx.emprestimos, ctx.equipamentos, ctx.membros)
  const emUso = ctx.equipamentos.filter(e => e.no_uso && e.situacao === 'disponivel')
  const vazio = pessoas.length === 0 && emUso.length === 0
  return (
    <div className={vazio ? 'painel-extra' : 'painel-extra com-conteudo'}>
      <section className="card com-quem-esta" aria-labelledby="h-com-quem">
        <h2 id="h-com-quem" className="secao-titulo">Com quem está</h2>
        {vazio && <div className="tudo-guardado"><b aria-hidden="true">✓</b><div><strong>Tudo guardado</strong><span className="muted">Para registrar uma saída, abra o item no Estoque e toque em Retirar.</span></div></div>}
        <ul className="pessoas-com">{pessoas.map(p => (
          <li key={p.chave} className={p.atrasado ? 'atrasado' : undefined}>
            <span className="iniciais" style={{ ['--cat' as string]: corDe(p.nome) }} aria-hidden="true">{iniciais(p.nome)}</span>
            <div><strong>{p.nome}</strong><span className="muted">{p.itens.length} {p.itens.length === 1 ? 'item' : 'itens'}{p.atrasado && ' · em atraso'}</span>
              <div className="itens-com">{p.itens.map(i => (
                <button key={i.id} onClick={() => abrir({ t: 'detalhe', id: i.id })}>{i.nome}{i.ate && <small className={emAtraso(i.ate) ? 'tom-aviso' : undefined}> até {dataBR(i.ate.slice(0, 10))}</small>}</button>
              ))}</div></div>
          </li>
        ))}</ul>
        {emUso.length > 0 && <>
          <h3 className="secao-titulo">Em uso agora</h3>
          <div className="itens-com">{emUso.map(e => <button key={e.id} onClick={() => abrir({ t: 'detalhe', id: e.id })}>{e.nome}<small> · {onde(e)}</small></button>)}</div>
        </>}
      </section>
    </div>
  )
}
