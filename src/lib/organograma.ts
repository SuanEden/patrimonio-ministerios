import type { Membro } from './tipos'

export interface Pessoa { id: string; nome: string; cargo: string; funcao: string; telefone: string | null }
export interface Nivel { titulo: string; pessoas: Pessoa[] }

export interface LiderGeral { nome: string; cargo: string }

/** Pastor → coordenador geral → líder → coordenadores → liderados. Níveis vazios não aparecem. */
export function niveis(membros: Membro[], gerais: LiderGeral[]): Nivel[] {
  const nomes = gerais.map(g => g.nome)
  const geral = (coord: boolean, cargo: string) => gerais.filter(g => (g.cargo === 'coordenador') === coord).map(g => ({ id: `geral-${g.nome}`, nome: g.nome, cargo, funcao: '', telefone: null }))
  const ativos = membros.filter(m => m.ativo)
  const pessoa = (m: Membro, cargo: string): Pessoa => ({ id: m.id, nome: m.nome, cargo, funcao: m.funcao ?? '', telefone: m.telefone ?? null })
  const de = (papel: Membro['papel'], cargo: string) => ativos.filter(m => m.papel === papel && !nomes.includes(m.nome)).map(m => pessoa(m, cargo)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return [
    { titulo: 'Pastor', pessoas: geral(false, 'Pastor') },
    { titulo: 'Coordenação geral', pessoas: geral(true, 'Coordenador geral') },
    { titulo: 'Liderança', pessoas: de('admin', 'Líder do ministério') },
    { titulo: 'Coordenação', pessoas: de('editor', 'Coordenador do ministério') },
    { titulo: 'Equipe', pessoas: de('leitor', 'Liderado') },
  ].filter(n => n.pessoas.length)
}
