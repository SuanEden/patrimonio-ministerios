/** Datas em texto "AAAA-MM-DD", como o banco guarda, sem fuso. */
export const isoDe = (ano: number, mes: number, dia: number) => {
  const d = new Date(Date.UTC(ano, mes, dia))
  return d.toISOString().slice(0, 10)
}

/** Semanas do mês começando no domingo; null preenche os dias de fora. */
export function diasDoMes(ano: number, mes: number): (string | null)[] {
  const vazios = new Date(Date.UTC(ano, mes, 1)).getUTCDay()
  const total = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  return [...Array<null>(vazios).fill(null), ...Array.from({ length: total }, (_, i) => isoDe(ano, mes, i + 1))]
}
