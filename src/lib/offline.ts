import { desligarAvisos } from './avisos'
import { supabase } from './supabase'

/** Cópia local só de leitura, para consultar o estoque sem internet. Apagada ao sair. */
const CHAVE = 'patrimonio-copia:'

export interface Copia { em: string; dados: unknown }

export function salvarCopia(ministerioId: string, dados: unknown) {
  try { localStorage.setItem(CHAVE + ministerioId, JSON.stringify({ em: new Date().toISOString(), dados } satisfies Copia)) } catch { /* cota cheia: segue sem cópia */ }
}

export function lerCopia<T>(ministerioId: string): { em: string; dados: T } | null {
  try {
    const bruto = localStorage.getItem(CHAVE + ministerioId)
    return bruto ? (JSON.parse(bruto) as { em: string; dados: T }) : null
  } catch { return null }
}

export function apagarCopias() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(CHAVE)) localStorage.removeItem(k)
}

export async function sair() {
  apagarCopias()
  // Sem internet ou sem os avisos no banco, sai do mesmo jeito.
  await Promise.race([desligarAvisos().catch(() => {}), new Promise(r => setTimeout(r, 2000))])
  await supabase?.auth.signOut()
}

export function bancoDesatualizado(e: unknown): boolean {
  const x = e as { code?: string; message?: string } | null
  return !!x && (x.code === '42703' || x.code === 'PGRST204' || x.code === 'PGRST205' || /column .* does not exist|schema cache/i.test(x.message ?? ''))
}
