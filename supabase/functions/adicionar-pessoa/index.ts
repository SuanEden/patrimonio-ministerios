// Função do Supabase: cria a conta (e-mail e senha inicial) de uma pessoa da equipe.
// Só líder daquele ministério ou pastor. Nunca troca a senha de uma conta que já existe.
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
  const { email, senha, ministerio } = await req.json().catch(() => ({}))
  if (typeof email !== 'string' || typeof senha !== 'string' || senha.length < 8 || typeof ministerio !== 'string') {
    return responder(400, { erro: 'Informe e-mail, ministério e uma senha com 8 caracteres ou mais.' })
  }
  const { data: papel, error } = await quem.rpc('papel_no_ministerio', { m: ministerio })
  if (error || papel !== 'admin') return responder(403, { erro: 'Só o líder ou o pastor cadastram pessoas.' })

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const criada = await admin.auth.admin.createUser({
    email: email.trim().toLowerCase(), password: senha, email_confirm: true, user_metadata: { senha_provisoria: true },
  })
  if (criada.error) {
    if (/already|registered|exists/i.test(criada.error.message)) return responder(200, { jaExistia: true })
    return responder(400, { erro: 'Não foi possível criar a conta.' })
  }
  return responder(200, { criada: true })
})
