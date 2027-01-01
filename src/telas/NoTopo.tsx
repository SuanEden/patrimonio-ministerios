import { useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useComputador } from '../lib/movimento'

/** No computador leva o conteúdo para a barra do topo; no celular fica onde está na tela. */
export function NoTopo({ lugar = 'acao', children }: { lugar?: 'acao' | 'busca'; children: ReactNode }) {
  const computador = useComputador()
  const [alvo, setAlvo] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => { setAlvo(document.getElementById(`topo-${lugar}`)) }, [lugar, computador])
  return computador && alvo ? createPortal(children, alvo) : <>{children}</>
}
