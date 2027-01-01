import { describe, it, expect } from 'vitest'
import { lerEtiqueta, linkDaEtiqueta, escolherLeitura } from './etiqueta'

const app = 'https://suaneden.github.io/patrimonio-ministerios/'
const op = { appUrl: app, siglaPadrao: 'MID' }

describe('lerEtiqueta', () => {
  it.each([
    ['MID-0014', 'MID-0014'],
    ['mid 14', 'MID-0014'],
    ['14', 'MID-0014'],
    ['LOU-7', 'LOU-0007'],
    ['MID-0101', 'MID-0101'],
    ['MID-123456', 'MID-123456'],
  ])('código digitado %s → %s', (e, s) => expect(lerEtiqueta(e, op)).toBe(s))

  it.each([
    'https://suaneden.github.io/patrimonio-midia-igreja/?patrimonio=MID-0014',
    'https://suaneden.github.io/patrimonio-midia-igreja/index.html?patrimonio=mid-14',
    'https://suaneden.github.io/patrimonio-midia-igreja?patrimonio=MID-0014',
  ])('etiqueta antiga impressa %s continua válida', l => expect(lerEtiqueta(l, op)).toBe('MID-0014'))

  it.each([
    `${app}?e=MID-0014`,
    `${app}#/e/MID-0014`,
    `${app}index.html?e=MID-0014`,
  ])('link novo %s', l => expect(lerEtiqueta(l, op)).toBe('MID-0014'))

  it.each([
    '',
    'MID-0000',
    'ABCDE-1',
    'https://exemplo.com/?patrimonio=MID-0014',
    'https://suaneden.github.io/outro/?patrimonio=MID-0014',
    'https://suaneden.github.io/patrimonio-midia-igreja/?patrimonio=MID-1&patrimonio=MID-2',
    `${app}?e=MID-1&e=MID-2`,
    `${app}?e=MID-1#/e/MID-2`,
    'https://user:x@suaneden.github.io/patrimonio-midia-igreja/?patrimonio=MID-0014',
    'texto qualquer',
  ])('recusa %s', l => expect(lerEtiqueta(l, op)).toBeNull())

  it('só número sem sigla padrão é recusado', () => {
    expect(lerEtiqueta('14', { appUrl: app })).toBeNull()
  })

  it('link gerado volta ao mesmo código', () => {
    expect(lerEtiqueta(linkDaEtiqueta('LOU-0003', app), op)).toBe('LOU-0003')
  })
})

describe('escolherLeitura', () => {
  const valido = (s: string) => lerEtiqueta(s, op) !== null
  it('prefere leitura nativa válida', () => expect(escolherLeitura(['x', 'MID-1'], () => 'MID-2', valido)).toBe('MID-1'))
  it('usa fallback quando nativo é inválido', () => expect(escolherLeitura(['x'], () => 'MID-2', valido)).toBe('MID-2'))
  it('sem fallback, devolve a inválida para avisar o usuário', () => expect(escolherLeitura(['x'], () => null, valido)).toBe('x'))
})

it('lê a etiqueta impressa com o endereço antigo no endereço novo', () => {
  expect(lerEtiqueta('https://suaneden.github.io/patrimonio-ministerios/?e=MID-0014', { appUrl: 'https://suaneden.github.io/ministerios/', siglaPadrao: 'MID' })).toBe('MID-0014')
})
