import { cliente } from './dados'

export const temAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export function chaveBinaria(base64url: string): Uint8Array<ArrayBuffer> {
  const b = atob(base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '='))
  return Uint8Array.from(b, c => c.charCodeAt(0))
}

// Lembranças deste aparelho.
const DESLIGOU = 'avisos-desligados' // a pessoa tocou em Desligar: não liga de novo sozinho
const PEDIU = 'avisos-pedidos' // já mostramos o "Permitir" uma vez
const ler = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const marcar = (k: string, v: boolean) => { try { if (v) localStorage.setItem(k, '1'); else localStorage.removeItem(k) } catch { /* sem armazenamento: segue */ } }

async function inscricao() {
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

async function servidor<T>(acao: 'chave' | 'testar'): Promise<T> {
  const { data, error } = await cliente().functions.invoke('avisos', { body: { acao } })
  if (error) throw new Error('Os avisos ainda não estão prontos no servidor.')
  return data as T
}

/** Só conta como ligado se este aparelho está mesmo registrado no banco. */
export async function avisosLigados() {
  if (!temAvisos() || Notification.permission !== 'granted') return false
  const s = await inscricao()
  if (!s) return false
  const { data } = await cliente().from('push_inscricoes').select('endpoint').eq('endpoint', s.endpoint)
  return !!data?.length
}

export async function ligarAvisos() {
  marcar(DESLIGOU, false)
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('O celular bloqueou os avisos. Libere nas configurações do site e tente de novo.')
  const { publica } = await servidor<{ publica: string }>('chave')
  const reg = await navigator.serviceWorker.ready
  let s: PushSubscription
  try {
    s = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBinaria(publica) })
  } catch (e) {
    throw new Error(`Este celular não aceitou o registro dos avisos (${e instanceof Error ? e.message : 'erro desconhecido'}).`)
  }
  const k = s.toJSON().keys ?? {}
  const { error } = await cliente().rpc('inscrever_aviso', { p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth })
  if (error) throw new Error(`Não foi possível registrar este aparelho (${error.message}).`)
}

export async function testarAviso() {
  await ligarAvisos() // registra de novo, caso o registro deste aparelho tenha se perdido
  const { enviados } = await servidor<{ enviados: number }>('testar')
  if (!enviados) throw new Error('O aviso não saiu. Desligue e ligue os avisos de novo.')
}

/**
 * Avisos ligados por padrão. Com a permissão já dada, registra o aparelho sem perguntar;
 * sem resposta ainda, o celular exige um toque: pede no primeiro toque, uma vez só.
 * Devolve a função que cancela a espera.
 */
export function ligarSozinho(): () => void {
  const nada = () => {}
  if (!temAvisos() || ler(DESLIGOU) || Notification.permission === 'denied') return nada
  const ligar = () => void ligarAvisos().catch(() => {}) // falhou: o botão em Avisos continua lá
  if (Notification.permission === 'granted') { ligar(); return nada }
  if (ler(PEDIU)) return nada
  const noToque = () => { marcar(PEDIU, true); ligar() }
  document.addEventListener('click', noToque, { once: true, capture: true })
  return () => document.removeEventListener('click', noToque, { capture: true })
}

/** O botão Desligar: vale para este aparelho até a pessoa ligar de novo. */
export async function desligarPorEscolha() {
  marcar(DESLIGOU, true)
  await desligarAvisos()
}

/** Também usado ao sair da conta, para o próximo usuário do aparelho não receber avisos alheios. */
export async function desligarAvisos() {
  if (!temAvisos()) return
  const s = await inscricao()
  if (!s) return
  await cliente().from('push_inscricoes').delete().eq('endpoint', s.endpoint)
  await s.unsubscribe()
}
