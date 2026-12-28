/** Cores de categoria do NEXO: o mesmo nome recebe sempre a mesma cor. */
const PALETA = ['#2dd4bf', '#6c6cf5', '#fb923c', '#ec4899', '#22d3ee', '#a78bfa', '#38bdf8', '#c084fc', '#d6a77a', '#94a3b8']

export function corDe(nome: string | null | undefined): string {
  if (!nome) return '#94a3b8'
  let h = 0
  for (const c of nome.trim().toLocaleLowerCase('pt-BR')) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETA[h % PALETA.length]
}

/** Cores de um gráfico: cada nome mantém a sua, sem duas iguais enquanto houver cor livre. */
export function coresDistintas(nomes: (string | null | undefined)[]): string[] {
  const usadas = new Set<string>()
  return nomes.map(n => {
    let cor = corDe(n)
    if (n && usadas.has(cor)) cor = PALETA.find(c => !usadas.has(c)) ?? cor
    usadas.add(cor)
    return cor
  })
}
