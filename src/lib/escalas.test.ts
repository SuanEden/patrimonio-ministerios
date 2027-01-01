import { describe, expect, it } from 'vitest'
import { mensagemEscala, meus, participacao, proximos, sobre, type Evento } from './escalas'
import { categoriaDoKit, podeEquipamento } from './permissoes'
import type { Equipamento } from './tipos'

const ev = (id: string, inicio: string, pessoas: string[] = []): Evento => ({ id, nome: `Culto ${id}`, inicio, recado: null, escalas: pessoas.map(membro_id => ({ membro_id, funcao: 'Câmera' })) })
const agora = new Date('2026-12-28T12:00:00')
const eventos = [ev('1', '2026-12-20T18:00:00', ['a', 'b']), ev('2', '2026-12-27T18:00:00', ['a']), ev('3', '2027-01-03T18:00:00', ['b']), ev('4', '2026-10-01T18:00:00', ['c'])]

describe('escalas', () => {
  it('separa os próximos e os meus', () => {
    expect(proximos(eventos, agora).map(e => e.id)).toEqual(['3'])
    expect(meus(eventos, 'b').map(e => e.id)).toEqual(['1', '3'])
  })
  it('conta quem serviu no período, sem contar o futuro', () => {
    const p = participacao(eventos, ['a', 'b', 'c', 'd'], 30, agora)
    expect(p.eventos).toBe(2)
    expect(p.linhas.map(l => [l.membro_id, l.vezes])).toEqual([['a', 2], ['b', 1], ['c', 0], ['d', 0]])
    expect(p.linhas[2].diasSem).toBe(87)
    expect(p.linhas[3].diasSem).toBeNull()
  })
  it('avisa conflito no mesmo dia e a frequência', () => {
    expect(sobre(eventos, 'b', '2027-01-03T09:00:00')).toBe('já está em Culto 3 neste dia')
    expect(sobre(eventos, 'd', '2027-01-03T09:00:00')).toContain('sem escala')
  })
  it('monta a mensagem por posto, com as vagas em branco', () => {
    const v = mensagemEscala({ ...ev('8', '2027-01-03T18:00:00', ['a']), chegada: 'Chegar 16h' }, new Map([['a', 'Ana']]), 'Juventude', [{ nome: 'Câmera', vagas: 2 }, { nome: 'Organização da igreja', vagas: 1 }])
    expect(v).toContain('*Câmera*\n1- Ana\n2- \n')
    expect(v).toContain('*Organização da igreja*\n⚠️ _Chegar 16h_\n1- ')
    const t = mensagemEscala(ev('9', '2027-01-03T18:00:00', ['a', 'b']), new Map([['a', 'Ana'], ['b', 'Bia']]), 'Mídia')
    expect(t).toContain('*Câmera*\n1- Ana\n2- Bia')
    expect(t).toContain('03/01')
  })
})

describe('permissões', () => {
  it('vale pela categoria ou pelo total', () => {
    expect([podeEquipamento(['equip:Áudio'], 'Áudio'), podeEquipamento(['equip:Áudio'], 'Vídeo'), podeEquipamento(['equip:Áudio'], null), podeEquipamento(['equip:*'], null)]).toEqual([true, false, false, true])
  })
  it('item de kit segue o principal', () => {
    const todos = [{ id: 'p', categoria: 'Áudio', anexado_a: null }] as Equipamento[]
    expect(categoriaDoKit({ categoria: 'Cabos', anexado_a: 'p' }, todos)).toBe('Áudio')
  })
})
