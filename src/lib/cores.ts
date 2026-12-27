/** Cores de categoria do NEXO: o mesmo nome recebe sempre a mesma cor. */
const PALETA = ['#2dd4bf', '#6c6cf5', '#fb923c', '#ec4899', '#22d3ee', '#a78bfa', '#38bdf8', '#c084fc', '#d6a77a', '#94a3b8']

export function corDe(nome: string | null | undefined): string {
  if (!nome) return '#94a3b8'
  let h = 0
  for (const c of nome.trim().toLocaleLowerCase('pt-BR')) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETA[h % PALETA.length]
}
