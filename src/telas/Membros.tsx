import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { PAPEL } from '../lib/formato'
import type { Membro, Papel } from '../lib/tipos'
import { Seletor } from './Seletor'

const vazio = (t: string) => (t.trim() === '' ? null : t.trim())

function traduzir(msg: string): string {
  if (msg.includes('ao menos um administrador')) return 'O ministério precisa ter ao menos um administrador ativo.'
  if (msg.includes('membros_email_unico')) return 'Já existe um membro com esse e-mail neste ministério.'
  if (msg.includes('membros_email_check')) return 'E-mail inválido.'
  return 'Não foi possível salvar. Confira os dados e tente de novo.'
}

export function Membros({ ctx }: { ctx: Contexto }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [funcao, setFuncao] = useState('')
  const [telefone, setTelefone] = useState('')
  const [papel, setPapel] = useState<Papel>('leitor')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function adicionar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    setOcupado(true)
    const { error } = await cliente().from('membros').insert({
      ministerio_id: ctx.vinculo.ministerio.id, nome: nome.trim(), email: vazio(email)?.toLowerCase() ?? null,
      funcao: vazio(funcao), telefone: vazio(telefone), papel,
    })
    setOcupado(false)
    if (error) return setErro(traduzir(error.message))
    setNome(''); setEmail(''); setFuncao(''); setTelefone(''); setPapel('leitor')
    await ctx.recarregar()
  }

  async function mudar(m: Membro, campos: Partial<Pick<Membro, 'papel' | 'ativo'>>) {
    setErro('')
    const { error } = await cliente().from('membros').update(campos).eq('id', m.id)
    if (error) setErro(traduzir(error.message))
    await ctx.recarregar()
  }

  return (
    <>
      <h1>Membros</h1>
      <div className="card">
        <p className="muted">
          {ctx.ehAdmin
            ? 'Cadastre aqui quem participa do ministério e o papel de cada um. Para a pessoa conseguir entrar, o responsável pelo projeto também precisa convidar o mesmo e-mail no Supabase (Authentication → Users → Invite user).'
            : 'Somente administradores cadastram membros. Você pode consultar quem participa.'}
        </p>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <ul className="lista">
        {ctx.membros.map(m => (
          <li key={m.id} className="card membro">
            <div className="linha-corpo">
              <strong>{m.nome}{m.id === ctx.vinculo.membroId ? ' (você)' : ''}</strong>
              <span className="muted">{[m.funcao, m.email, m.telefone].filter(Boolean).join(' · ') || 'Sem contato'}</span>
              <span className="selos">
                <span className={`selo ${m.ativo ? 'selo-ok' : 'selo-neutro'}`}>{m.ativo ? 'Ativo' : 'Inativo'}</span>
                <span className="selo selo-info">{PAPEL[m.papel]}</span>
                {!m.user_id && <span className="selo selo-aviso">Aguardando primeiro acesso</span>}
              </span>
            </div>
            {ctx.ehAdmin && (
              <div className="acoes">
                <Seletor aria-label={`Papel de ${m.nome}`} value={m.papel} onChange={e => void mudar(m, { papel: e.target.value as Papel })}>
                  {Object.entries(PAPEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Seletor>
                <button className="btn btn-sec" onClick={() => void mudar(m, { ativo: !m.ativo })}>{m.ativo ? 'Desativar' : 'Reativar'}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {ctx.ehAdmin && (
        <form className="card form-grande" onSubmit={adicionar}>
          <h2>Adicionar membro</h2>
          <div className="grade">
            <label>Nome<input required minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>E-mail (usado para entrar)<input type="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>Função<input maxLength={60} placeholder="Câmera, áudio, projeção…" value={funcao} onChange={e => setFuncao(e.target.value)} /></label>
            <label>Telefone<input maxLength={30} inputMode="tel" value={telefone} onChange={e => setTelefone(e.target.value)} /></label>
            <label>Papel
              <Seletor value={papel} onChange={e => setPapel(e.target.value as Papel)}>
                {Object.entries(PAPEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>
            </label>
          </div>
          <p className="muted">Administrador: tudo, inclusive membros. Editor: cadastra, movimenta e orça. Leitor: consulta e escaneia.</p>
          <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Adicionar'}</button></div>
        </form>
      )}
    </>
  )
}
