import type { Papel } from './tipos'

export type Cargo = Papel | 'pastor' | 'coordenador'

/** Cargos que a pessoa pode criar ou mudar: só os abaixo do seu. O coordenador geral (TI) pode todos. O banco confere. */
export function cargosQuePossoDar(meu: Papel, geral?: 'pastor' | 'coordenador'): Cargo[] {
  if (geral === 'coordenador') return ['pastor', 'coordenador', 'admin', 'editor', 'leitor']
  if (geral === 'pastor') return ['coordenador', 'admin', 'editor', 'leitor']
  if (meu === 'admin') return ['editor', 'leitor']
  return meu === 'editor' ? ['leitor'] : []
}

export const eCoordenador = (m: { papel: Papel; coordena?: boolean }) => m.papel === 'editor' || (m.papel === 'admin' && !!m.coordena)

/** Todos os cargos da pessoa no ministério; quem não tem nenhum é liderado. */
export function cargosDoMembro(m: { papel: Papel; coordena?: boolean }, tesoureiro: boolean): string[] {
  const cargos = [...(m.papel === 'admin' ? ['Líder do ministério'] : []), ...(eCoordenador(m) ? ['Coordenador'] : []), ...(tesoureiro ? ['Tesoureiro'] : [])]
  return cargos.length ? cargos : ['Liderado']
}
