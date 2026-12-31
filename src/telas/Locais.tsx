import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { Icone } from '../lib/icones'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { useLocais, type Local } from '../lib/locais'

/** A lista de locais que aparece ao cadastrar um item. */
export function Locais({ ctx }: { ctx: Contexto }) {
  const m = ctx.vinculo.ministerio.id
  const { locais, faltaBanco, recarregar } = useLocais(m)
  const [novo, setNovo] = useState('')
  const [editando, setEditando] = useState<Local | null>(null)
  const [erro, setErro] = useState('')
  const itens = (nome: string) => ctx.equipamentos.filter(e => e.local === nome).length

  async function feito(error: { code?: string } | null, aviso: string) {
    if (error) return setErro(error.code === '23505' ? 'Já existe um local com esse nome.' : 'Não foi possível salvar. Tente de novo.')
    setErro(''); setNovo(''); setEditando(null); avisar(aviso)
    await recarregar(); await ctx.recarregar()
  }
  const criar = async (ev: FormEvent) => { ev.preventDefault(); if (novo.trim()) await feito((await cliente().from('locais').insert({ ministerio_id: m, nome: novo.trim() })).error, 'Local criado') }
  const renomear = async (ev: FormEvent) => { ev.preventDefault(); if (editando?.nome.trim()) await feito((await cliente().from('locais').update({ nome: editando.nome.trim() }).eq('id', editando.id)).error, 'Local renomeado') }
  async function apagar(l: Local) {
    const n = itens(l.nome)
    if (!await confirmarExclusao(n ? `Tirar "${l.nome}" da lista? ${n === 1 ? 'O item continua' : `Os ${n} itens continuam`} com esse local escrito.` : `Tirar "${l.nome}" da lista?`, 'Tirar')) return
    await feito((await cliente().from('locais').delete().eq('id', l.id)).error, 'Local tirado')
  }

  return (
    <>
      <h1>Locais</h1>
      <p className="muted">Onde as coisas ficam. Esta lista aparece ao cadastrar um item.</p>
      {faltaBanco && <p className="erro" role="alert">O banco precisa da atualização dos locais. Rode o arquivo SQL no Supabase.</p>}
      {!ctx.podeEditar && <p className="muted">Só o líder e o coordenador mudam a lista.</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {ctx.podeEditar && locais && <form className="card com-botao" onSubmit={criar}>
        <input aria-label="Nome do novo local" placeholder="Novo local: Altar, Sala de mídia…" maxLength={80} value={novo} onChange={e => setNovo(e.target.value)} />
        <button className="btn" disabled={!novo.trim()}>Adicionar</button>
      </form>}
      {locais?.length === 0 && <div className="card"><p className="muted">Nenhum local ainda.</p></div>}
      <ul className="locais">{locais?.map(l => (
        <li key={l.id} className="card">
          {editando?.id === l.id ? (
            <form className="com-botao" onSubmit={renomear}>
              <input autoFocus aria-label={`Novo nome de ${l.nome}`} maxLength={80} value={editando.nome} onChange={e => setEditando({ ...editando, nome: e.target.value })} />
              <button className="btn">Salvar</button>
              <button type="button" className="btn btn-sec" onClick={() => setEditando(null)}>Cancelar</button>
            </form>
          ) : (
            <>
              <span className="icone-caixa"><Icone nome="local" /></span>
              <span className="linha-corpo"><strong>{l.nome}</strong><span className="muted">{itens(l.nome)} {itens(l.nome) === 1 ? 'item' : 'itens'}</span></span>
              {ctx.podeEditar && <span className="acoes-local">
                <button className="btn btn-sec" aria-label={`Renomear ${l.nome}`} onClick={() => setEditando(l)}>Renomear</button>
                <button className="btn btn-sec" aria-label={`Tirar ${l.nome}`} onClick={() => void apagar(l)}>Tirar</button>
              </span>}
            </>
          )}
        </li>
      ))}</ul>
    </>
  )
}
