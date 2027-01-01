/** O que cada ministério usa no dia a dia, pelo nome dele. */
export type TipoRegistro = 'conferencia' | 'compra' | 'validade' | 'visita' | 'ocorrencia' | 'aviso'
export interface Registro { id: string; tipo: TipoRegistro; texto: string; detalhe: string | null; data: string | null; feito_em: string | null; autor: string | null; criado_em: string }

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function secoesDe(ministerio: string): (Exclude<TipoRegistro, 'aviso'> | 'dizimos')[] {
  const m = simples(ministerio)
  if (m.includes('cozinha')) return ['compra', 'validade', 'conferencia']
  if (m.includes('obreiro')) return ['ocorrencia', 'conferencia']
  if (m.includes('familia')) return ['visita', 'conferencia']
  if (m.includes('financeiro')) return ['dizimos', 'conferencia']
  return ['conferencia']
}

/** Itens prontos para começar a lista de conferência. */
export function sugestoes(ministerio: string): string[] {
  const m = simples(ministerio)
  if (/louvor|musica/.test(m)) return ['Microfones ligados e testados', 'Pilhas dos microfones', 'Instrumentos afinados', 'Retorno funcionando']
  if (m.includes('midia')) return ['Internet funcionando', 'Projetor e telas', 'Câmeras carregadas', 'Transmissão testada']
  if (/zeladoria|limpeza/.test(m)) return ['Varrer o templo', 'Limpar os banheiros', 'Repor papel e sabonete', 'Tirar o lixo']
  return []
}

/** Situação de um mantimento pela validade (datas no formato AAAA-MM-DD). */
export function validade(data: string, hoje: string): 'vencido' | 'vencendo' | 'ok' {
  if (data < hoje) return 'vencido'
  return (Date.parse(data) - Date.parse(hoje)) / 864e5 <= 15 ? 'vencendo' : 'ok'
}
