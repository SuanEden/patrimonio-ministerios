// Função do Supabase: cria a conta (e-mail e senha inicial) de uma pessoa da equipe.
// Só líder ou coordenador daquele ministério, ou pastor. Ao cadastrar, nunca troca a senha de uma conta que já existe.
// Com acao 'email', troca o e-mail de entrada. Com acao 'resetar', dá uma senha nova; quem pode é decidido no banco (conta_para_resetar).
// A chave service_role fica só aqui, no servidor; o site nunca a recebe.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const url = Deno.env.get('SUPABASE_URL')!
  const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { acao, membro, email, senha, ministerio } = await req.json().catch(() => ({}))
  const servidor = () => createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  if (acao === 'email') {
    // Trocar o e-mail de entrada: a própria pessoa, ou quem pode trocar a senha dela.
    const novo = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (typeof membro !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novo)) return responder(400, { erro: 'Esse e-mail não é válido.' })
    const eu = (await quem.auth.getUser()).data.user
    const linha = (await quem.from('membros').select('user_id, email').eq('id', membro).maybeSingle()).data
    if (!eu || !linha) return responder(403, { erro: 'Só quem está acima troca o e-mail de alguém.' })
    let conta = linha.user_id as string | null
    if (conta !== eu.id) {
      const alvo = await quem.rpc('conta_para_resetar', { p: membro })
      if (alvo.error?.message.includes('não tem conta')) return responder(200, { semConta: true })
      if (alvo.error || !alvo.data) return responder(403, { erro: alvo.error?.message ?? 'Não permitido.' })
      conta = alvo.data as string
    }
    const admin = servidor()
    const trocada = await admin.auth.admin.updateUserById(conta!, { email: novo, email_confirm: true })
    if (trocada.error) return responder(400, { erro: 'Esse e-mail já está em uso ou não é aceito.' })
    await admin.from('membros').update({ email: novo }).eq('user_id', conta!)
    await admin.from('pastores').update({ email: novo }).eq('user_id', conta!)
    return responder(200, { trocado: true })
  }
  if (acao === 'resetar') {
    if (typeof membro !== 'string' || typeof senha !== 'string' || senha.length < 8) return responder(400, { erro: 'Pedido incompleto.' })
    const alvo = await quem.rpc('conta_para_resetar', { p: membro })
    if (alvo.error || !alvo.data) return responder(403, { erro: alvo.error?.message ?? 'Não permitido.' })
    const trocada = await servidor().auth.admin.updateUserById(alvo.data as string, { password: senha, user_metadata: { senha_provisoria: true } })
    if (trocada.error) return responder(400, { erro: 'Não foi possível trocar a senha.' })
    return responder(200, { trocada: true, email: trocada.data.user.email })
  }
  if (typeof email !== 'string' || typeof senha !== 'string' || senha.length < 8 || typeof ministerio !== 'string') {
    return responder(400, { erro: 'Informe e-mail, ministério e uma senha com 8 caracteres ou mais.' })
  }
  const { data: papel, error } = await quem.rpc('papel_no_ministerio', { m: ministerio })
  if (error || (papel !== 'admin' && papel !== 'editor')) return responder(403, { erro: 'Só o líder, o coordenador ou o pastor cadastram pessoas.' })

  const admin = servidor()
  const criada = await admin.auth.admin.createUser({
    email: email.trim().toLowerCase(), password: senha, email_confirm: true, user_metadata: { senha_provisoria: true },
  })
  if (criada.error) {
    if (/already|registered|exists/i.test(criada.error.message)) return responder(200, { jaExistia: true })
    return responder(400, { erro: 'Não foi possível criar a conta.' })
  }
  return responder(200, { criada: true })
})
