import { useState, type FormEvent } from 'react'
import { erroDoEnvio, erroDoLink, lerAcesso } from '../lib/acesso'
import { supabase } from '../lib/supabase'

export function Entrar() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [porLink, setPorLink] = useState(() => !!erroDoLink(window.location.hash))
  const [entrando, setEntrando] = useState(false)
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'enviado'>('livre')
  const [erro, setErro] = useState(() => erroDoLink(window.location.hash))
  const [colado, setColado] = useState('')
  const [conferindo, setConferindo] = useState(false)

  // Para quando o link abre em outro navegador: a pessoa cola aqui e entra neste.
  async function entrar(valor: string) {
    if (!supabase) return
    const acesso = lerAcesso(valor)
    if (!acesso) return setErro('Cole o link inteiro do e-mail (ou o código de números).')
    if ('token' in acesso && !email.trim()) return setErro('Para usar o código, preencha também o e-mail.')
    setErro('')
    setConferindo(true)
    const { error } = await supabase.auth.verifyOtp(
      'token' in acesso ? { email: email.trim(), token: acesso.token, type: 'email' } : { token_hash: acesso.token_hash, type: 'email' })
    if (error) {
      setErro('Esse link venceu ou já foi usado. Peça um novo e não toque nele: só copie.')
      setConferindo(false)
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    if (!porLink) {
      setErro(''); setEntrando(true)
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
      if (error) {
        setErro(/invalid/i.test(error.message) ? 'E-mail ou senha não conferem. Se ainda não criou senha, use o link por e-mail.' : 'Não foi possível entrar. Verifique a conexão.')
        setEntrando(false)
      }
      return
    }
    setErro('')
    setEstado('enviando')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      // Sem cadastro aberto: só entra quem foi convidado ou já tem conta.
      options: { emailRedirectTo: window.location.href.split('#')[0], shouldCreateUser: false },
    })
    if (error) {
      setErro(erroDoEnvio(error))
      setEstado('livre')
    } else setEstado('enviado')
  }

  return (
    <main className="centro">
      <form className="form card" onSubmit={enviar}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={48} height={48} />
        <h1>Ministérios</h1>
        <p className="muted">{porLink ? 'Enviaremos um link de acesso para o e-mail cadastrado. Depois de entrar, crie sua senha em Mais.' : 'Entre com o e-mail cadastrado pelo líder do seu ministério.'}</p>
        <label>
          E-mail
          <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        {!porLink ? <>
          <label>Senha<input type="password" required autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} /></label>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button className="btn" disabled={entrando}>{entrando ? 'Entrando…' : 'Entrar'}</button>
          <button type="button" className="link" onClick={() => { setErro(''); setPorLink(true) }}>Primeiro acesso ou esqueci a senha</button>
        </> : <>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {estado === 'enviado' ? (
          <p className="ok" role="status">Link enviado. No celular: segure o dedo no link do e-mail, toque em “Copiar link” e cole abaixo.</p>
        ) : (
          <button className="btn" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Receber link de acesso'}</button>
        )}
        <details open={estado === 'enviado'}>
          <summary>Já tenho o link ou código do e-mail</summary>
          <label>
            Cole aqui
            <input value={colado} autoComplete="one-time-code" autoCapitalize="off" spellCheck={false}
              onChange={e => setColado(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void entrar(colado) } }} />
          </label>
          <button type="button" className="btn btn-sec" disabled={conferindo || !colado.trim()} onClick={() => void entrar(colado)}>
            {conferindo ? 'Entrando…' : 'Entrar com o link'}
          </button>
        </details>
          <button type="button" className="link" onClick={() => { setErro(''); setPorLink(false) }}>Voltar para entrar com senha</button>
        </>}
      </form>
    </main>
  )
}
