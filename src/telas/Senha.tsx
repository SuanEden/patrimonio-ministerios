import { useState, type FormEvent } from 'react'
import { cliente } from '../lib/dados'

/** Criar ou trocar a própria senha. */
export function Senha({ aoSalvar }: { aoSalvar?: () => void }) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(''); setOk(false); setOcupado(true)
    const { error } = await cliente().auth.updateUser({ password: senha, data: { senha_provisoria: false } })
    setOcupado(false)
    if (error) return setErro(/same|different/i.test(error.message) ? 'Escolha uma senha diferente da atual.' : 'Não foi possível salvar a senha. Tente uma mais longa.')
    setSenha(''); setOk(true); aoSalvar?.()
  }

  return (
    <form className="card form-grande" onSubmit={salvar}>
      <label>Nova senha (8 caracteres ou mais)
        <input type="password" required minLength={8} autoComplete="new-password" value={senha} onChange={e => setSenha(e.target.value)} />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {ok && <p className="ok" role="status">Senha salva.</p>}
      <button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar senha'}</button>
    </form>
  )
}
