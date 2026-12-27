import { useEffect, useState, useSyncExternalStore } from 'react'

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

export const valoresOcultos = () => document.documentElement.dataset.valores === 'ocultos'

/** Olhinho: desfoca os valores na tela deste aparelho. Devolve o novo estado. */
export function alternarValores(): boolean {
  const ocultar = !valoresOcultos()
  if (ocultar) document.documentElement.dataset.valores = 'ocultos'
  else delete document.documentElement.dataset.valores
  localStorage.setItem('valores', ocultar ? 'ocultos' : '')
  return ocultar
}

export function escolherCor(cor: 'indigo' | 'verde') {
  if (cor === 'verde') document.documentElement.dataset.cor = 'verde'
  else delete document.documentElement.dataset.cor
  localStorage.setItem('cor', cor)
}

const COMPUTADOR = '(min-width: 761px)'
const assinar = (avisar: () => void) => {
  const m = window.matchMedia(COMPUTADOR)
  m.addEventListener('change', avisar)
  return () => m.removeEventListener('change', avisar)
}
/** Tela de computador (menu lateral), acompanhando o redimensionamento. */
export const useComputador = () => useSyncExternalStore(assinar, () => window.matchMedia(COMPUTADOR).matches)

export function alternarLetra() {
  const grande = document.documentElement.dataset.letra !== 'grande'
  if (grande) document.documentElement.dataset.letra = 'grande'
  else delete document.documentElement.dataset.letra
  localStorage.setItem('letra', grande ? 'grande' : '')
}
