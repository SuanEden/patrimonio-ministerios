/** Funções sugeridas por ministério. O campo continua livre: dá para escrever qualquer outra. */
const POR_MINISTERIO: [RegExp, string[]][] = [
  [/louvor/, ['Ministro(a) de louvor', 'Vocal', 'Violão', 'Guitarra', 'Baixo', 'Teclado', 'Bateria']],
  [/midia/, ['Câmera', 'Corte ao vivo', 'Áudio', 'Projeção', 'Iluminação', 'Fotografia', 'Redes sociais']],
  [/infantil/, ['Professor(a)', 'Auxiliar', 'Recepção das crianças', 'Lanche']],
  [/jovens|adolescentes/, ['Coordenador(a)', 'Recepção', 'Dinâmicas', 'Intercessão']],
  [/obreiro/, ['Porta', 'Recepção', 'Santa ceia', 'Oferta', 'Intercessão']],
  [/limpeza/, ['Templo', 'Banheiros', 'Cozinha', 'Área externa']],
]
const GERAIS = ['Coordenador(a)', 'Secretário(a)', 'Tesoureiro(a)', 'Apoio']

/** As já usadas no ministério primeiro, depois as sugeridas para ele. */
export function sugerirFuncoes(ministerio: string, usadas: (string | null | undefined)[]): string[] {
  const nome = ministerio.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const prontas = POR_MINISTERIO.find(([r]) => r.test(nome))?.[1] ?? GERAIS
  return [...new Set([...usadas.map(f => f?.trim()).filter(Boolean) as string[], ...prontas])]
}

/** O campo guarda várias funções separadas por vírgula. */
export const separarFuncoes = (texto: string | null | undefined): string[] =>
  [...new Set((texto ?? '').split(',').map(f => f.trim()).filter(Boolean))]

export function alternarFuncao(texto: string, funcao: string): string {
  const atuais = separarFuncoes(texto)
  return (atuais.includes(funcao) ? atuais.filter(f => f !== funcao) : [...atuais, funcao]).join(', ')
}
