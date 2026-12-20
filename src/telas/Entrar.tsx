import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function Entrar() {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'enviado'>('livre')
  const [erro, setErro] = useState('')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErro('')
    setEstado('enviando')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      // Sem cadastro aberto: só entra quem foi convidado ou já tem conta.
      options: { emailRedirectTo: window.location.href.split('#')[0], shouldCreateUser: false },
    })
    if (error) {
      setErro('Não foi possível enviar o link. Confira o e-mail ou peça um convite ao líder do ministério.')
      setEstado('livre')
    } else setEstado('enviado')
  }

  return (
    <main className="centro">
      <form className="form card" onSubmit={enviar}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={48} height={48} />
        <h1>Patrimônio</h1>
        <p className="muted">Entre com o e-mail cadastrado pelo líder do seu ministério. Enviaremos um link de acesso.</p>
        <label>
          E-mail
          <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {estado === 'enviado' ? (
          <p className="ok" role="status">Link enviado. Abra seu e-mail neste aparelho.</p>
        ) : (
          <button className="btn" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Receber link de acesso'}</button>
        )}
      </form>
    </main>
  )
}
