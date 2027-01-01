// Função do Supabase: avisos no celular (Web Push).
// acao 'chave' e 'testar': pessoa logada. acao 'diario': só o agendamento do banco (segredo).
// As chaves dos avisos são criadas aqui na primeira vez e ficam no banco, que só esta função lê.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-segredo',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

interface Config { publica: string; privada: string; segredo_cron: string }
interface Inscricao { endpoint: string; user_id: string; p256dh: string; auth: string }

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const url = Deno.env.get('SUPABASE_URL')!
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  async function config(): Promise<Config> {
    const ler = async () => (await db.from('push_config').select('publica, privada, segredo_cron').maybeSingle()).data as Config | null
    const atual = await ler()
    if (atual) return atual
    const novas = webpush.generateVAPIDKeys()
    await db.from('push_config').insert({ publica: novas.publicKey, privada: novas.privateKey }) // se outro pedido criou antes, fica a dele
    const criada = await ler()
    if (!criada) throw new Error('sem configuração')
    return criada
  }

  async function mandar(c: Config, i: Inscricao, titulo: string, corpo: string) {
    try {
      await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify({ titulo, corpo }), {
        vapidDetails: { subject: 'https://suaneden.github.io/patrimonio-ministerios/', publicKey: c.publica, privateKey: c.privada }, TTL: 43200,
      })
      return true
    } catch (e) {
      // Aparelho que desinstalou ou bloqueou: apaga a inscrição.
      const s = (e as { statusCode?: number }).statusCode
      if (s === 404 || s === 410) await db.from('push_inscricoes').delete().eq('endpoint', i.endpoint)
      return false
    }
  }

  try {
    const { acao } = await req.json().catch(() => ({}))
    const c = await config()

    if (acao === 'diario') {
      if (req.headers.get('x-segredo') !== c.segredo_cron) return responder(403, { erro: 'Não permitido.' })
      const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Fortaleza' })
      const avisos = await db.rpc('avisos_do_dia', { hoje })
      if (avisos.error) return responder(500, { erro: 'Não foi possível montar os avisos.' })
      let enviados = 0
      for (const a of avisos.data as { user_id: string; chave: string; titulo: string; corpo: string }[]) {
        const aparelhos = (await db.from('push_inscricoes').select('*').eq('user_id', a.user_id)).data as Inscricao[] | null
        if (!aparelhos?.length) continue
        // Já avisado hoje: a chave repetida é recusada pelo banco.
        if ((await db.from('push_enviados').insert({ user_id: a.user_id, chave: a.chave, dia: hoje })).error) continue
        for (const i of aparelhos) if (await mandar(c, i, a.titulo, a.corpo)) enviados++
      }
      return responder(200, { enviados })
    }

    const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '')
    const { data: { user } } = await quem.auth.getUser(token)
    if (!user) return responder(401, { erro: 'Entre na sua conta.' })
    if (acao === 'chave') return responder(200, { publica: c.publica })
    if (acao === 'testar') {
      const aparelhos = (await db.from('push_inscricoes').select('*').eq('user_id', user.id)).data as Inscricao[] | null
      let enviados = 0
      for (const i of aparelhos ?? []) if (await mandar(c, i, 'Ministérios', 'Os avisos estão funcionando neste aparelho.')) enviados++
      return responder(200, { enviados })
    }
    return responder(400, { erro: 'Pedido desconhecido.' })
  } catch {
    return responder(500, { erro: 'Os avisos ainda não estão prontos no servidor.' })
  }
})
