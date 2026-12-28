import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { lerCopia, salvarCopia } from './lib/offline'
import type { Vinculo, Papel, Ministerio } from './lib/tipos'
import { Abertura } from './telas/Abertura'
import { Entrar } from './telas/Entrar'
import { CriarMinisterio } from './telas/CriarMinisterio'
import { Shell } from './telas/Shell'
import { Senha } from './telas/Senha'

type Linha = { id: string; papel: Papel; ministerios: Ministerio | null }

export default function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  const [vinculos, setVinculos] = useState<Vinculo[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const carregar = useCallback(async () => {
    if (!supabase || !sessao) return
    setErro('')
    const chave = `vinculos-${sessao.user.id}`
    if (!navigator.onLine) {   // aparelho avisa que está sem internet: não espera as tentativas de rede
      const copia = lerCopia<Vinculo[]>(chave)
      if (copia?.dados.length) return setVinculos(copia.dados)
    }
    await supabase.rpc('aceitar_convites')
    // Se o banco ainda não foi atualizado, a função não existe e ninguém é tratado como pastor.
    const pastor = (await supabase.rpc('e_pastor')).data === true
    // Sem a atualização do banco a função não existe: quem passa no e_pastor é pastor.
    const geral = pastor ? (await supabase.rpc('lideranca_geral')).data as { cargo: 'pastor' | 'coordenador'; eu: boolean }[] | null : null
    const cargoGeral = (Array.isArray(geral) && geral.find(g => g.eu)?.cargo) || 'pastor'
    const { data, error } = await supabase
      .from('membros')
      .select('id, papel, ministerios(id, nome, sigla, cor)')
      .eq('user_id', sessao.user.id)
      .eq('ativo', true)
    if (error) {
      const copia = lerCopia<Vinculo[]>(chave)   // sem internet: usa os ministérios lembrados neste aparelho
      if (copia?.dados.length) return setVinculos(copia.dados)
      return setErro('Não foi possível carregar seus ministérios. Verifique a conexão e tente de novo.')
    }
    let lista: Vinculo[] = (data as unknown as Linha[]).filter(l => l.ministerios).map(l => ({ membroId: l.id, papel: l.papel, ministerio: l.ministerios! }))
    if (pastor) {
      const todos = await supabase.from('ministerios').select('id, nome, sigla, cor').order('nome')
      if (todos.error) return setErro('Não foi possível carregar os ministérios. Verifique a conexão e tente de novo.')
      lista = (todos.data as Ministerio[]).map(m => ({ membroId: lista.find(v => v.ministerio.id === m.id)?.membroId ?? '', papel: 'admin', pastor: true, cargoGeral, ministerio: m }))
    }
    salvarCopia(chave, lista)
    setVinculos(lista)
  }, [sessao])

  useEffect(() => { void carregar() }, [carregar])

  if (!supabase) {
    return <main className="centro"><div className="card form"><h1>Configuração pendente</h1>
      <p className="muted">Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja .env.example).</p></div></main>
  }
  if (sessao === undefined) return <Abertura texto="Carregando…" />
  if (!sessao) return <Entrar />
  // Senha dada pelo líder: a pessoa cria a própria antes de usar.
  if (sessao.user.user_metadata?.senha_provisoria && navigator.onLine) return (
    <main className="centro"><div className="form"><h1>Crie sua senha</h1><p className="muted">A senha que você usou é provisória. Escolha uma só sua.</p><Senha /></div></main>
  )
  if (erro) return <main className="centro"><div className="card form"><p className="erro" role="alert">{erro}</p><button className="btn" onClick={carregar}>Tentar de novo</button></div></main>
  if (!vinculos) return <Abertura texto="Carregando ministérios…" />
  if (vinculos.length === 0) return <CriarMinisterio aoCriar={carregar} />
  return <Shell vinculos={vinculos} aoMudar={carregar} />
}
