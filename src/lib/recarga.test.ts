import { afterEach, describe, expect, it, vi } from 'vitest'
import { telaRecarregada } from './recarga'

const como = (type: string) => vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type }] as unknown as PerformanceEntryList)

describe('telaRecarregada', () => {
  const p = { rota: 'membros', vista: { t: 'lista' } }
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
  const janela = () => vi.stubGlobal('window', { location: { search: '' }, history: { state: { p } } })

  it('no F5 volta à tela em que estava', () => { janela(); como('reload'); expect(telaRecarregada()).toEqual(p) })
  it('ao abrir o app começa do Início', () => { janela(); como('navigate'); expect(telaRecarregada()).toBeUndefined() })
})
