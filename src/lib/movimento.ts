import { useEffect, useState } from 'react'

export const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Número que sobe de zero até o valor na primeira exibição; parado se o aparelho pede menos movimento. */
export function useContador(valor: number, duracao = 700): number {
  const [atual, setAtual] = useState(() => (semMovimento() ? valor : 0))
  useEffect(() => {
    let quadro = 0
    const inicio = performance.now()
    const passo = (agora: number) => {
      const t = semMovimento() ? 1 : Math.min(1, (agora - inicio) / duracao)
      setAtual(Math.round(valor * (1 - (1 - t) ** 3)))
      if (t < 1) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [valor, duracao])
  return atual
}

/** Troca o tema com revelação circular a partir do botão, quando o navegador permite. */
export function trocarTema(origem?: { x: number; y: number }) {
  const raiz = document.documentElement
  const aplicar = () => {
    const escuro = raiz.dataset.tema === 'escuro'
    if (escuro) delete raiz.dataset.tema
    else raiz.dataset.tema = 'escuro'
    localStorage.setItem('tema', escuro ? 'claro' : 'escuro')
  }
  if (!('startViewTransition' in document) || semMovimento()) return aplicar()
  raiz.style.setProperty('--tema-x', `${origem?.x ?? innerWidth / 2}px`)
  raiz.style.setProperty('--tema-y', `${origem?.y ?? innerHeight / 2}px`)
  document.startViewTransition(aplicar)
}
