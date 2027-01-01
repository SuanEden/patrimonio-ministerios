/**
 * Leitura de etiquetas patrimoniais (QR-READER-001 adaptado para vários ministérios).
 *
 * Aceita:
 *  - código digitado: "MID-0014", "mid 14", "14" (usa a sigla padrão);
 *  - link do sistema novo: <app>/?e=MID-0014 ou <app>/#/e/MID-0014;
 *  - link das etiquetas já impressas do sistema antigo:
 *    https://suaneden.github.io/patrimonio-midia-igreja/?patrimonio=MID-0014
 * Recusa QR de outros sites, links com parâmetro repetido e códigos fora do formato.
 */

export const LINK_LEGADO = 'https://suaneden.github.io/patrimonio-midia-igreja/'
/** Endereço usado antes do nome "Ministérios": há etiquetas impressas com ele. */
export const LINK_ANTERIOR = 'https://suaneden.github.io/patrimonio-ministerios/'

export interface OpcoesLeitura {
  /** Endereço do app (origem + caminho base), ex.: https://suaneden.github.io/patrimonio-ministerios/ */
  appUrl: string
  /** Sigla usada quando só o número é digitado. */
  siglaPadrao?: string
  /** Links antigos aceitos (por padrão, o do sistema 1.x da Mídia). */
  legados?: { url: string; parametro: string }[]
}

const CODIGO = /^([A-Z]{2,4})[\s-]*(\d{1,6})$/
const SO_NUMERO = /^\d{1,6}$/

function normalizarCodigo(bruto: string, siglaPadrao?: string): string | null {
  const t = bruto.trim().toUpperCase()
  if (SO_NUMERO.test(t)) {
    if (!siglaPadrao) return null
    return formatar(siglaPadrao, t)
  }
  const m = t.match(CODIGO)
  return m ? formatar(m[1], m[2]) : null
}

function formatar(sigla: string, numero: string): string | null {
  const n = Number(numero)
  if (!Number.isSafeInteger(n) || n < 1) return null
  return `${sigla}-${String(n).padStart(4, '0')}`
}

function mesmoCaminho(u: URL, base: URL): boolean {
  const limpar = (p: string) => p.replace(/\/(?:index\.html)?$/, '')
  return u.origin === base.origin && limpar(u.pathname) === limpar(base.pathname) && !u.username && !u.password
}

export function lerEtiqueta(bruto: unknown, opcoes: OpcoesLeitura): string | null {
  const texto = String(bruto ?? '').trim()
  if (!texto || texto.length > 2000) return null

  let url: URL | null = null
  try {
    url = new URL(texto)
  } catch {
    url = null
  }
  if (!url) return normalizarCodigo(texto, opcoes.siglaPadrao)

  if (mesmoCaminho(url, new URL(opcoes.appUrl))) {
    const valores = url.searchParams.getAll('e')
    const hash = url.hash.match(/^#\/e\/([^/?#]+)$/)
    if (valores.length === 1 && !hash) return normalizarCodigo(valores[0])
    if (valores.length === 0 && hash) return normalizarCodigo(decodeURIComponent(hash[1]))
    return null
  }

  const legados = opcoes.legados ?? [{ url: LINK_LEGADO, parametro: 'patrimonio' }, { url: LINK_ANTERIOR, parametro: 'e' }]
  for (const l of legados) {
    if (mesmoCaminho(url, new URL(l.url))) {
      const valores = url.searchParams.getAll(l.parametro)
      return valores.length === 1 ? normalizarCodigo(valores[0]) : null
    }
  }
  return null
}

/** Link gravado no QR das etiquetas novas. */
export function linkDaEtiqueta(codigo: string, appUrl: string): string {
  const u = new URL(appUrl)
  u.search = ''
  u.hash = ''
  u.searchParams.set('e', codigo)
  return u.toString()
}

/** Escolhe a primeira leitura válida do detector nativo; senão usa o fallback (jsQR). */
export function escolherLeitura(nativos: string[], fallback: () => string | null, valido: (s: string) => boolean): string | null {
  let invalido: string | null = null
  for (const v of nativos) {
    if (!v) continue
    if (valido(v)) return v
    invalido ??= v
  }
  return fallback() ?? invalido
}
