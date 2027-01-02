/** Ao abrir o app começa no Início; só ao recarregar (F5) volta à tela em que estava,
 *  que o próprio navegador guarda no histórico. */
export function telaRecarregada<R, V>(): { rota: R; vista: V } | undefined {
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  if (nav?.type !== 'reload' || new URLSearchParams(window.location.search).size) return undefined
  return (window.history.state as { p?: { rota: R; vista: V } } | null)?.p
}
