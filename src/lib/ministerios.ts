export const MINISTERIOS_PADRAO = ['Louvor', 'Infantil', 'Jovens e Adolescentes', 'Mídia', 'Obreiros', 'Zeladoria', 'Cozinha', 'Família', 'Financeiro', 'Coordenação']

const limpo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Sugestões que ainda não existem (ignora acento e maiúscula). */
export const semRepetir = (sugestoes: string[], existentes: string[]) => {
  const ja = existentes.map(limpo)
  return sugestoes.filter(s => !ja.some(n => n === limpo(s) || n.includes(limpo(s))))
}

/** Sigla de 3 letras ainda não usada, tirada do nome. */
export function siglaLivre(nome: string, usadas: string[]): string {
  const letras = limpo(nome).replace(/[^a-z]/g, '').toUpperCase()
  if (letras.length < 2) return ''
  const opcoes = [letras.slice(0, 3)]
  for (let i = 3; i < letras.length; i++) opcoes.push(letras.slice(0, 2) + letras[i])
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') opcoes.push(letras.slice(0, 2) + c)
  return opcoes.find(s => !usadas.includes(s)) ?? ''
}
