import { useSyncExternalStore } from 'react'

type Convite = Event & { prompt: () => Promise<unknown> }
let convite: Convite | null = null
const ouvintes = new Set<() => void>()
const mudar = (c: Convite | null) => { convite = c; ouvintes.forEach(f => f()) }

// O navegador avisa quando o app pode ser instalado; guardamos para oferecer no menu.
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); mudar(e as Convite) })
window.addEventListener('appinstalled', () => mudar(null))

/** Função para instalar, ou null quando o navegador não oferece (ou já está instalado). */
export function useInstalar(): (() => void) | null {
  const c = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => convite)
  return c ? () => { void c.prompt(); mudar(null) } : null
}
