import { expect, it } from 'vitest'
import { gerarSenha } from './senha'

it('gera senha de 10 caracteres sem os que se confundem, diferente a cada vez', () => {
  const senhas = Array.from({ length: 50 }, () => gerarSenha())
  for (const s of senhas) expect(s).toMatch(/^[a-hj-km-np-zA-HJ-NP-Z2-9]{10}$/)
  expect(new Set(senhas).size).toBe(50)
})
