import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function CriarMinisterio({ aoCriar }: { aoCriar: () => void }) {
  const [nome, setNome] = useState('Mídia')
  const [sigla, setSigla] = useState('MID')
  const [seuNome, setSeuNome] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [pode, setPode] = useState(true)
  useEffect(() => { void supabase?.rpc('pode_criar_ministerio').then(r => setPode(r.data !== false)) }, [])

  async function criar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErro('')
    setSalvando(true)
    const { error } = await supabase.rpc('criar_ministerio', { p_nome: nome, p_sigla: sigla, p_nome_membro: seuNome })
    setSalvando(false)
    if (error) setErro(error.message.includes('duplicate') ? 'Essa sigla já está em uso.' : 'Não foi possível criar o ministério.')
    else aoCriar()
  }

  if (!pode) return (
    <main className="centro">
      <div className="form card">
        <h1>Sem ministério ainda</h1>
        <p className="muted">Sua conta entrou, mas não está em nenhum ministério. Peça ao líder para cadastrar este mesmo e-mail.</p>
        <button className="btn" onClick={() => aoCriar()}>Já fui cadastrado</button>
        <button className="btn btn-sec" onClick={() => void supabase?.auth.signOut()}>Sair</button>
      </div>
    </main>
  )

  return (
    <main className="centro">
      <form className="form card" onSubmit={criar}>
        <h1>Primeiro acesso</h1>
        <p className="muted">Você ainda não participa de nenhum ministério. Crie o seu ou peça um convite ao líder.</p>
        <label>Nome do ministério<input required minLength={2} maxLength={80} value={nome} onChange={e => setNome(e.target.value)} /></label>
        <label>Sigla das etiquetas (2 a 4 letras)<input required pattern="[A-Za-z]{2,4}" value={sigla} onChange={e => setSigla(e.target.value.toUpperCase())} /></label>
        <label>Seu nome<input required minLength={2} maxLength={120} autoComplete="name" value={seuNome} onChange={e => setSeuNome(e.target.value)} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn" disabled={salvando}>{salvando ? 'Criando…' : 'Criar ministério'}</button>
      </form>
    </main>
  )
}
