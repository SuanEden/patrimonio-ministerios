/** Para onde vai cada planilha: o sistema adivinha pelas colunas, e a pessoa pode trocar. */
export type Destino = 'estoque' | 'locais' | 'membros' | 'ministerios'

export const DESTINOS: Record<Destino, { rotulo: string; colunas: string }> = {
  estoque: { rotulo: 'Estoque (itens)', colunas: 'Nome, Etiqueta, Categoria, Valor, Local, Quantidade…' },
  locais: { rotulo: 'Locais', colunas: 'Local' },
  membros: { rotulo: 'Membros e cargos', colunas: 'Nome, E-mail, Telefone, Cargo, Função, Ministério' },
  ministerios: { rotulo: 'Ministérios', colunas: 'Ministério, Sigla' },
}

export const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()

/** Posição da primeira coluna cujo título está na lista. */
export const coluna = (titulos: string[], ...nomes: string[]) => titulos.map(semAcento).findIndex(t => nomes.includes(t))

export function detectar(titulos: string[], arquivo: string): Destino {
  const tem = (...n: string[]) => coluna(titulos, ...n) >= 0
  const nomeArquivo = semAcento(arquivo)
  const deItem = tem('valor', 'etiqueta', 'codigo', 'categoria', 'marca', 'quantidade', 'patrimonio')
  if (!deItem && (tem('email', 'e-mail', 'telefone', 'celular', 'cargo', 'funcao') || /membro|usuario|pessoa|equipe/.test(nomeArquivo))) return 'membros'
  if (!deItem && (tem('sigla') || (tem('ministerio') && !tem('nome')) || /ministerio/.test(nomeArquivo))) return 'ministerios'
  if (!deItem && (tem('local', 'locais', 'sala') || /local|locais/.test(nomeArquivo))) return 'locais'
  return 'estoque'
}

export interface LinhaMembro { nome: string; email: string | null; telefone: string | null; funcao: string | null; papel: 'admin' | 'editor' | 'leitor'; ministerio: string }

export function lerMembros(linhas: string[][]): LinhaMembro[] {
  const t = linhas[0]
  const nome = Math.max(0, coluna(t, 'nome', 'membro', 'usuario'))
  const de = (r: string[], ...n: string[]) => { const i = coluna(t, ...n); return i < 0 ? '' : (r[i] ?? '').trim() }
  return linhas.slice(1).flatMap(r => {
    const n = (r[nome] ?? '').trim()
    if (n.length < 2) return []
    const cargo = semAcento(de(r, 'cargo'))
    const email = de(r, 'email', 'e-mail').toLowerCase()
    return [{
      nome: n.slice(0, 120), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
      telefone: de(r, 'telefone', 'celular', 'whatsapp').slice(0, 30) || null, funcao: de(r, 'funcao').slice(0, 200) || null,
      papel: cargo.startsWith('lider do') || cargo === 'lider' ? 'admin' as const : cargo.startsWith('coord') ? 'editor' as const : 'leitor' as const,
      ministerio: de(r, 'ministerio'),
    }]
  })
}

/** Nomes sem repetir, de uma coluna escolhida pelo título (ou a primeira). */
export function lerNomes(linhas: string[][], ...titulos: string[]): string[] {
  const i = Math.max(0, coluna(linhas[0], ...titulos))
  const vistos = new Map<string, string>()
  for (const r of linhas.slice(1)) {
    const n = (r[i] ?? '').trim()
    if (n.length >= 2 && !vistos.has(semAcento(n))) vistos.set(semAcento(n), n.slice(0, 80))
  }
  return [...vistos.values()]
}
