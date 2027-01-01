import { describe, expect, it } from 'vitest'
import { niveis } from './organograma'
import type { Membro } from './tipos'

const m = (nome: string, papel: Membro['papel'], ativo = true) => ({ id: nome, nome, papel, ativo }) as Membro

describe('organograma', () => {
  it('não esconde um homônimo de alguém da liderança geral', () => {
    const n = niveis([{ ...m('Paulo', 'leitor'), id: 'outro' }], [{ nome: 'Paulo', cargo: 'pastor', membros: ['x'] }])
    expect(n.map(x => x.titulo)).toEqual(['Pastor', 'Equipe'])
  })

  it('monta os níveis sem repetir o pastor e sem inativos', () => {
    const n = niveis([m('Paulo', 'admin'), m('Lia', 'admin'), m('Bia', 'leitor'), m('Ana', 'leitor'), m('Saiu', 'editor', false)], [{ nome: 'Paulo', cargo: 'pastor' }, { nome: 'Carla', cargo: 'coordenador' }])
    expect(n.map(x => [x.titulo, x.pessoas.map(p => p.nome)])).toEqual([['Pastor', ['Paulo']], ['Lideranças', ['Carla', 'Lia']], ['Equipe', ['Ana', 'Bia']]])
  })

  it('põe coordenador e tesoureiro no nível dos cargos internos e soma os cargos', () => {
    const n = niveis([{ ...m('Lia', 'admin'), coordena: true }, m('Caio', 'editor'), m('Tita', 'leitor')], [], [{ membro_id: 'Tita', user_id: null, geral: false }, { membro_id: 'Lia', user_id: null, geral: false }])
    expect(n.map(x => [x.titulo, x.pessoas.map(p => p.cargo)])).toEqual([['Lideranças', ['Líder do ministério · Coordenador · Tesoureiro']], ['Cargos do ministério', ['Coordenador', 'Tesoureiro']]])
  })
})
