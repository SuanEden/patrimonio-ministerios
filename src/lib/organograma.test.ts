import { describe, expect, it } from 'vitest'
import { niveis } from './organograma'
import type { Membro } from './tipos'

const m = (nome: string, papel: Membro['papel'], ativo = true) => ({ id: nome, nome, papel, ativo }) as Membro

describe('organograma', () => {
  it('monta os níveis sem repetir o pastor e sem inativos', () => {
    const n = niveis([m('Paulo', 'admin'), m('Lia', 'admin'), m('Bia', 'leitor'), m('Ana', 'leitor'), m('Saiu', 'editor', false)], [{ nome: 'Paulo', cargo: 'pastor' }, { nome: 'Carla', cargo: 'coordenador' }])
    expect(n.map(x => [x.titulo, x.pessoas.map(p => p.nome)])).toEqual([['Pastor', ['Paulo']], ['Coordenação geral', ['Carla']], ['Liderança', ['Lia']], ['Equipe', ['Ana', 'Bia']]])
  })
})
