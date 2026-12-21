import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { lerCopia, salvarCopia } from './lib/offline'
import type { Vinculo, Papel, Ministerio } from './lib/tipos'
import { Entrar } from './telas/Entrar'
import { CriarMinisterio } from './telas/CriarMinisterio'
import { Shell } from './telas/Shell'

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
    const lista = (data as unknown as Linha[]).filter(l => l.ministerios).map(l => ({ membroId: l.id, papel: l.papel, ministerio: l.ministerios! }))
    salvarCopia(chave, lista)
    setVinculos(lista)
  }, [sessao])

  useEffect(() => { void carregar() }, [carregar])

  if (!supabase) {
    return <main className="centro"><div className="card form"><h1>Configuração pendente</h1>
      <p className="muted">Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja .env.example).</p></div></main>
  }
  if (sessao === undefined) return <main className="centro"><p className="muted" role="status">Carregando…</p></main>
  if (!sessao) return <Entrar />
  if (erro) return <main className="centro"><div className="card form"><p className="erro" role="alert">{erro}</p><button className="btn" onClick={carregar}>Tentar de novo</button></div></main>
  if (!vinculos) return <main className="centro"><p className="muted" role="status">Carregando ministérios…</p></main>
  if (vinculos.length === 0) return <CriarMinisterio aoCriar={carregar} />
  return <Shell vinculos={vinculos} />
}
