import { useLayoutEffect, useRef } from 'react'

/** Destaque que desliza até o item escolhido (o TabMark do NEXO Bank). Vai dentro do grupo de botões. */
export function Marca() {
  const marca = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const span = marca.current!, grupo = span.parentElement!
    const por = () => {
      const alvo = grupo.querySelector<HTMLElement>('[aria-current="page"]:not(.fab), [aria-pressed="true"]')
      const pronto = !!alvo && alvo.offsetWidth > 0
      grupo.classList.toggle('com-marca', pronto)
      if (!pronto) return
      const a = alvo.getBoundingClientRect(), g = grupo.getBoundingClientRect()
      span.style.width = `${a.width}px`
      span.style.height = `${a.height}px`
      span.style.transform = `translate(${a.left - g.left + grupo.scrollLeft - grupo.clientLeft}px, ${a.top - g.top + grupo.scrollTop - grupo.clientTop}px)`
    }
    por()
    const mudou = new MutationObserver(por)
    mudou.observe(grupo, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed', 'aria-expanded'] })
    const tamanho = typeof ResizeObserver === 'function' ? new ResizeObserver(por) : undefined
    tamanho?.observe(grupo)
    return () => { mudou.disconnect(); tamanho?.disconnect() }
  }, [])
  return <span ref={marca} className="marca-desliza" aria-hidden="true" />
}
