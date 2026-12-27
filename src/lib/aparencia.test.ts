import { describe, it, expect } from 'vitest'
import { agrupar, iconeDe } from './aparencia'
import { partesDoValor } from './totais'
import type { Equipamento } from './tipos'

const item = (local: string | null, valor: number) => ({ local, valor_centavos: valor, tipo: 'patrimonio', quantidade: 1 }) as Equipamento

describe('aparência', () => {
  it('escolhe o ícone pela categoria, com ou sem acento', () => {
    expect(iconeDe('Vídeo e câmeras')).toBe('camera')
    expect(iconeDe('Áudio')).toBe('microfone')
    expect(iconeDe('Cabos')).toBe('cabo')
    expect(iconeDe(null, 'consumivel')).toBe('consumivel')
  })
  it('agrupa por local, o mais valioso primeiro e sem local por último', () => {
    const g = agrupar([item(null, 900), item('Sala', 100), item('Templo', 500)], 'local')
    expect(g.map(x => x.nome)).toEqual(['Templo', 'Sala', ''])
  })
  it('separa os centavos', () => {
    expect(partesDoValor('R$ 18.450,00')).toEqual(['R$ 18.450', ',00'])
  })
})
