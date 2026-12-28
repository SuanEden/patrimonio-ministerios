import { cliente } from './dados'

export const temAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export function chaveBinaria(base64url: string): Uint8Array<ArrayBuffer> {
  const b = atob(base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '='))
  return Uint8Array.from(b, c => c.charCodeAt(0))
}

async function inscricao() {
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

async function servidor<T>(acao: 'chave' | 'testar'): Promise<T> {
  const { data, error } = await cliente().functions.invoke('avisos', { body: { acao } })
  if (error) throw new Error('Os avisos ainda não estão prontos no servidor.')
  return data as T
}

export const avisosLigados = async () => temAvisos() && Notification.permission === 'granted' && !!(await inscricao())

export async function ligarAvisos() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('O celular bloqueou os avisos. Libere nas configurações do site e tente de novo.')
  const { publica } = await servidor<{ publica: string }>('chave')
  const reg = await navigator.serviceWorker.ready
  const s = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBinaria(publica) })
  const k = s.toJSON().keys ?? {}
  const { error } = await cliente().rpc('inscrever_aviso', { p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth })
  if (error) throw new Error('Não foi possível ligar os avisos. O banco precisa da atualização.')
}

export async function testarAviso() {
  const { enviados } = await servidor<{ enviados: number }>('testar')
  if (!enviados) throw new Error('O aviso não saiu. Desligue e ligue os avisos de novo.')
}

/** Também usado ao sair da conta, para o próximo usuário do aparelho não receber avisos alheios. */
export async function desligarAvisos() {
  if (!temAvisos()) return
  const s = await inscricao()
  if (!s) return
  await cliente().from('push_inscricoes').delete().eq('endpoint', s.endpoint)
  await s.unsubscribe()
}
