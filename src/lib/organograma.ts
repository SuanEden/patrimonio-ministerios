import type { Membro } from './tipos'

export interface Pessoa { id: string; nome: string; cargo: string; funcao: string; telefone: string | null }
export interface Nivel { titulo: string; pessoas: Pessoa[] }

/** `membros`: cadastros dessa pessoa nos ministérios. Sem ele (banco antigo), compara pelo nome. */
export interface LiderGeral { nome: string; cargo: string; membros?: string[] }

/** Ordem de poder: pastor → lideranças → cargos internos → liderados. Níveis vazios não aparecem. */
export function niveis(membros: Membro[], gerais: LiderGeral[], tesoureiros: { membro_id: string | null; user_id: string | null; geral: boolean }[] = []): Nivel[] {
  const eGeral = (m: Membro) => gerais.some(g => g.membros ? g.membros.includes(m.id) : g.nome === m.nome)
  const geral = (coord: boolean, cargo: string) => gerais.filter(g => (g.cargo === 'coordenador') === coord).map(g => ({ id: `geral-${g.nome}`, nome: g.nome, cargo, funcao: '', telefone: null }))
  const ativos = membros.filter(m => m.ativo && !eGeral(m))
  const pessoa = (m: Membro, cargo: string): Pessoa => ({ id: m.id, nome: m.nome, cargo, funcao: m.funcao ?? '', telefone: m.telefone ?? null })
  const porNome = (l: Pessoa[]) => l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const tes = (m: Membro) => tesoureiros.some(t => t.membro_id === m.id)
  const tesGeral = (m: Membro) => tesoureiros.some(t => t.geral && !!m.user_id && t.user_id === m.user_id)
  const cargos = (m: Membro) => [...(tesGeral(m) ? ['Tesoureiro geral'] : []), ...(m.papel === 'admin' ? ['Líder do ministério'] : []),
    ...(m.papel === 'editor' || (m.papel === 'admin' && m.coordena) ? ['Coordenador'] : []), ...(tes(m) ? ['Tesoureiro'] : [])]
  // Cada pessoa aparece uma vez, no cargo mais alto, com todos os cargos escritos.
  const nivelDe = (m: Membro) => m.papel === 'admin' || tesGeral(m) ? 1 : m.papel === 'editor' || tes(m) ? 2 : 3
  const doNivel = (n: number) => porNome(ativos.filter(m => nivelDe(m) === n).map(m => pessoa(m, cargos(m).join(' · ') || 'Liderado')))
  return [
    { titulo: 'Pastor', pessoas: geral(false, 'Pastor') },
    { titulo: 'Lideranças', pessoas: [...geral(true, 'Coordenador geral'), ...doNivel(1)] },
    { titulo: 'Cargos do ministério', pessoas: doNivel(2) },
    { titulo: 'Equipe', pessoas: doNivel(3) },
  ].filter(n => n.pessoas.length)
}
