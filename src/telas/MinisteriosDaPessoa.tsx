import { useCallback, useEffect, useState } from 'react'
import { cargosDoMembro, cargosQuePossoDar, eCoordenador, type Cargo } from '../lib/cargos'
import { corDe } from '../lib/cores'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { avisar, confirmarExclusao } from '../lib/interacao'
import type { Membro, Papel, Vinculo } from '../lib/tipos'
import { Seletor } from './Seletor'

interface Linha { id: string; ministerio_id: string; user_id: string | null; email: string | null; papel: Papel; coordena?: boolean; ativo: boolean }

/** Todos os ministérios de uma pessoa (a mesma conta ou o mesmo e-mail), com o cargo em cada um. O banco confere quem pode. */
export function MinisteriosDaPessoa({ ctx, m, ministerios, fechar }: { ctx: Contexto; m: Membro; ministerios: Vinculo[]; fechar: () => void }) {
  const [linhas, setLinhas] = useState<Linha[] | null>(null)
  const [erro, setErro] = useState('')
  const meuGeral = ctx.vinculo.pastor ? ctx.vinculo.cargoGeral ?? 'pastor' : undefined
  const ids = ministerios.map(v => v.ministerio.id).join(',')
  const mail = m.email?.toLowerCase() ?? ''
  const conta = m.user_id

  const carregar = useCallback(async () => {
    const r = await cliente().from('membros').select('*').in('ministerio_id', ids.split(','))
    if (r.error) return setErro('Não foi possível carregar os ministérios dessa pessoa.')
    setLinhas((r.data as Linha[]).filter(l => l.id === m.id || (!!conta && l.user_id === conta) || (!!mail && l.email?.toLowerCase() === mail)))
  }, [ids, m.id, mail, conta])
  useEffect(() => { void carregar() }, [carregar, m])

  const dou = (v: Vinculo) => cargosQuePossoDar(v.papel, meuGeral)
  const dele = ministerios.flatMap(v => {
    const l = linhas?.find(x => x.ministerio_id === v.ministerio.id && (x.ativo || x.id === m.id))
    return l ? [{ v, l }] : []
  })
  const fora = ministerios.filter(v => !dele.some(d => d.v === v) && dou(v).includes('leitor'))

  const souEu = !!conta && conta === ctx.membros.find(x => x.id === ctx.vinculo.membroId)?.user_id
  // A si mesmo, só a liderança geral tira, e nunca do último ministério (ficaria sem ficha).
  const podeTirar = !souEu || (!!meuGeral && dele.length > 1)

  const geralDele = !!conta && ctx.tesoureiros.some(t => t.geral && t.user_id === conta)
  async function tesoureiro(funcao: 'definir_tesoureiro' | 'definir_tesoureiro_geral', membro: string, sim: boolean) {
    setErro('')
    const { error } = await cliente().rpc(funcao, { p_membro: membro, p_sim: sim })
    if (error) return setErro(/^(Só|Essa)/.test(error.message) ? error.message : 'Não foi possível salvar. Falta rodar no Supabase a atualização dos tesoureiros.')
    await ctx.carregarTesoureiros()
    avisar(funcao === 'definir_tesoureiro' ? 'Cargo salvo' : 'Salvo')
  }

  const falhou = (msg: string) => setErro(msg.includes('ao menos um administrador') ? 'O ministério precisa ter ao menos um líder ativo.'
    : msg.includes('abaixo do seu') ? msg : 'Não foi possível salvar. Tente de novo.')
  async function depois(texto: string) { avisar(texto); await carregar(); await ctx.recarregar() }

  async function mudarCargo(l: Linha, campos: { papel: Papel; coordena?: boolean }) {
    setErro('')
    const { error } = await cliente().from('membros').update(campos).eq('id', l.id)
    if (error) return falhou(error.message)
    await depois('Cargo salvo')
  }
  const marcarLider = (l: Linha, sim: boolean) => mudarCargo(l, sim
    ? { papel: 'admin', ...(l.papel === 'editor' ? { coordena: true } : {}) }
    : { papel: eCoordenador(l) ? 'editor' : 'leitor', ...(l.coordena ? { coordena: false } : {}) })
  const marcarCoordenador = (l: Linha, sim: boolean) => l.papel === 'admin'
    ? mudarCargo(l, { papel: 'admin', coordena: sim })
    : mudarCargo(l, { papel: sim ? 'editor' : 'leitor' })

  async function colocar(para: string) {
    setErro('')
    const dados = { nome: m.nome, telefone: m.telefone, papel: 'leitor', ativo: true }
    let { error } = await cliente().from('membros').insert({ ...dados, ministerio_id: para, email: m.email, user_id: conta })
    // Já passou por lá antes: reativa o cadastro antigo.
    const antigo = linhas?.find(l => l.ministerio_id === para)
    if (error?.message.includes('membros_email_unico') && antigo) ({ error } = await cliente().from('membros').update({ ativo: true }).eq('id', antigo.id))
    if (error) return falhou(error.message)
    await depois('Colocado no ministério')
  }

  async function tirar(l: Linha, nome: string) {
    setErro('')
    const emprestado = await cliente().from('emprestimos_abertos').select('membro_id').eq('membro_id', l.id)
    if (emprestado.data?.length) return setErro(`${m.nome} está com item emprestado em ${nome}. Registre a devolução antes.`)
    if (!await confirmarExclusao(`Tirar ${m.nome} de ${nome}? Some das escalas e equipes desse ministério.`, 'Tirar')) return
    const { data, error } = await cliente().from('membros').delete().eq('id', l.id).select('id')
    if (error || !data?.length) return falhou(error?.message ?? '')
    if (l.id === m.id) fechar()
    await depois(souEu ? 'Você saiu do ministério' : 'Tirado do ministério')
  }

  if (!linhas) return erro ? <p className="erro" role="alert">{erro}</p> : <p className="muted" role="status">Carregando ministérios…</p>
  return (
    <section className="pessoa-ministerios" aria-label="Ministérios desta pessoa">
      <h3>Ministérios desta pessoa · {dele.length}</h3>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul>{dele.map(({ v, l }) => {
        const posso = dou(v)
        // Tesoureiro fica no mesmo nível do coordenador: só o líder e acima mudam.
        const tes = ctx.tesoureiros.some(t => t.membro_id === l.id)
        const mudo = posso.includes(l.papel as Cargo) && (!tes || posso.includes('editor'))
        // Cargos internos: o líder e acima; num líder, só ele mesmo ou a liderança geral.
        const internos = posso.includes('editor') && (l.papel !== 'admin' || souEu || posso.includes('admin'))
        const caixas = [
          { nome: 'Líder', marcado: l.papel === 'admin', pode: posso.includes('admin') && mudo, mudar: (x: boolean) => void marcarLider(l, x) },
          { nome: 'Coordenador', marcado: eCoordenador(l), pode: internos, mudar: (x: boolean) => void marcarCoordenador(l, x) },
          { nome: 'Tesoureiro', marcado: tes, pode: internos || ctx.tesoureiros.some(t => t.geral && t.eu), mudar: (x: boolean) => void tesoureiro('definir_tesoureiro', l.id, x) },
        ]
        return <li key={l.id}>
          <i aria-hidden="true" style={{ background: v.ministerio.cor || corDe(v.ministerio.nome) }} />
          <span><strong>{v.ministerio.nome}</strong><small>{!l.ativo ? 'Inativo' : cargosDoMembro(l, tes).join(' · ')}</small></span>
          {mudo && podeTirar && <button type="button" className="tirar" aria-label={`Tirar de ${v.ministerio.nome}`} title="Tirar deste ministério" onClick={() => void tirar(l, v.ministerio.nome)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10 11v5M14 11v5" /></svg></button>}
          <fieldset className="caixinhas"><legend className="so-leitor">Cargos em {v.ministerio.nome}</legend>
            {caixas.map(c => <label key={c.nome}><input type="checkbox" checked={c.marcado} disabled={!c.pode} onChange={e => c.mudar(e.target.checked)} />{c.nome}</label>)}
          </fieldset>
        </li>
      })}</ul>
      {(meuGeral || geralDele) && <label className="chave tesoureiro-geral"><span><strong>Tesoureiro geral</strong><small>{conta ? 'mexe no caixa de todos os ministérios' : 'a pessoa precisa entrar no sistema uma vez antes'}</small></span>
        <input type="checkbox" role="switch" disabled={!meuGeral || !conta} checked={geralDele} onChange={e => void tesoureiro('definir_tesoureiro_geral', m.id, e.target.checked)} /></label>}
      {fora.length > 0 && (mail || conta
        ? <label>Colocar em outro ministério
          <Seletor aria-label="Colocar em outro ministério" value="" onChange={e => { if (e.target.value) void colocar(e.target.value) }}>
            <option value="">Escolher…</option>
            {fora.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
          </Seletor></label>
        : <p className="muted">Para colocar em outro ministério, o membro precisa de e-mail.</p>)}
    </section>
  )
}
