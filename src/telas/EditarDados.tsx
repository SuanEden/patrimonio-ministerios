import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { avisar, confirmar } from '../lib/interacao'
import type { Membro } from '../lib/tipos'

const curinga = (t: string) => t.replace(/[\\%_]/g, '\\$&')

/** Nome, telefone e e-mail. Vale para todos os ministérios da pessoa; o e-mail de entrada é trocado no servidor. */
export function EditarDados({ ctx, m, fechar }: { ctx: Contexto; m: Membro; fechar: () => void }) {
  const [nome, setNome] = useState(m.nome)
  const [telefone, setTelefone] = useState(m.telefone ?? '')
  const [email, setEmail] = useState(m.email ?? '')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const antes = m.email?.toLowerCase() ?? '', novo = email.trim().toLowerCase()
    if (antes && !novo) return setErro('O e-mail não pode ficar vazio.')
    if (antes && novo !== antes && !await confirmar(`Trocar o e-mail de ${m.nome} para ${novo}? A entrada passa a ser com o novo, com a mesma senha.`, 'Trocar e-mail')) return
    setOcupado(true)
    const falhou = (msg: string) => { setOcupado(false); setErro(msg) }
    if (antes && novo !== antes) {
      const r = await cliente().functions.invoke('adicionar-pessoa', { body: { acao: 'email', membro: m.id, email: novo } })
      if (r.error || !(r.data?.trocado || r.data?.semConta)) {
        const corpo = await (r.error as { context?: Response } | null)?.context?.json?.().catch(() => null) as { erro?: string } | null | undefined
        return falhou(/^(Só|Essa|Esse)/.test(corpo?.erro ?? '') ? corpo!.erro! : 'Não foi possível trocar o e-mail. Atualize a função "adicionar-pessoa" no Supabase.')
      }
    }
    // Os cadastros da mesma pessoa; o banco só deixa mudar onde você tem permissão.
    const dados = { nome: nome.trim(), telefone: telefone.trim() || null, ...(novo !== antes ? { email: novo } : {}) }
    const tabela = () => cliente().from('membros').update(dados)
    const r = await tabela().eq('id', m.id).select('id')
    if (r.error || !r.data?.length) return falhou(r.error?.message.includes('membros_email_unico') ? 'Já existe um membro com esse e-mail.' : 'Não foi possível salvar.')
    if (m.user_id) await tabela().eq('user_id', m.user_id)
    if (antes) await tabela().ilike('email', curinga(novo !== antes ? antes : novo))
    await ctx.recarregar()
    avisar('Dados salvos'); fechar()
  }

  return (
    <form className="form-grande editar-pessoa" onSubmit={salvar}>
      <div className="grade">
        <label>Nome<input required minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
        <label>Telefone<input maxLength={30} inputMode="tel" value={telefone} onChange={e => setTelefone(e.target.value)} /></label>
        <label>E-mail<input type="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button><button type="button" className="btn btn-sec" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}
