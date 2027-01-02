import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const rpc = vi.fn(async () => ({ error: null }))
vi.mock('./dados', () => ({ cliente: () => ({
  rpc,
  functions: { invoke: async () => ({ data: { publica: 'AAAA' }, error: null }) },
  from: () => ({ delete: () => ({ eq: async () => ({}) }) }),
}) }))
import { desligarPorEscolha, ligarSozinho } from './avisos'

const inscrito = { endpoint: 'https://exemplo/1', toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => true }
const reg = { pushManager: { getSubscription: async () => inscrito, subscribe: async () => inscrito } }
let permissao: NotificationPermission
let toques: (() => void)[]
let guardado: Map<string, string>

beforeEach(() => {
  permissao = 'default'; toques = []; guardado = new Map(); rpc.mockClear()
  vi.stubGlobal('window', { PushManager: 1, Notification: 1 })
  vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(reg), getRegistration: async () => reg } })
  vi.stubGlobal('Notification', { get permission() { return permissao }, requestPermission: async () => (permissao = 'granted') })
  vi.stubGlobal('document', { addEventListener: (_: string, f: () => void) => { toques.push(f) }, removeEventListener: () => {} })
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => { guardado.set(k, v) }, removeItem: (k: string) => { guardado.delete(k) } })
})
afterEach(() => { vi.unstubAllGlobals() })

it('pede no primeiro toque e registra o aparelho', async () => {
  ligarSozinho()
  expect(rpc).not.toHaveBeenCalled()
  toques[0]()
  await vi.waitFor(() => expect(rpc).toHaveBeenCalled())
})

it('não pede duas vezes a quem fechou a pergunta', () => {
  guardado.set('avisos-pedidos', '1')
  ligarSozinho()
  expect(toques).toHaveLength(0)
})

it('com permissão dada, liga sem toque', async () => {
  permissao = 'granted'
  ligarSozinho()
  await vi.waitFor(() => expect(rpc).toHaveBeenCalled())
})

it('quem desligou continua desligado', async () => {
  permissao = 'granted'
  await desligarPorEscolha()
  ligarSozinho()
  expect(toques).toHaveLength(0)
  expect(rpc).not.toHaveBeenCalled()
})
