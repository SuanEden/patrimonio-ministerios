/** O que a pessoa colou do e-mail: o link inteiro ou só o código numérico. */
export type Acesso = { token_hash: string } | { token: string } | null

export function lerAcesso(texto: string): Acesso {
  const t = texto.trim()
  const codigo = t.replace(/\s+/g, '')
  if (/^\d{6,10}$/.test(codigo)) return { token: codigo }
  // Alguns leitores de e-mail embrulham o link em outro, com o original codificado.
  let link = t
  for (let i = 0; i < 2; i++) {
    const m = link.match(/\/auth\/v1\/verify\?(?:[^#\s]*&)?token=([A-Za-z0-9_-]+)/)
    if (m) return { token_hash: m[1] }
    try { link = decodeURIComponent(link) } catch { break }
  }
  return null
}

/** Mensagem quando o link volta com erro no endereço (vencido ou já usado). */
export function erroDoLink(hash: string): string {
  return /(^#|&)error(_code)?=/.test(hash) ? 'Esse link venceu ou já foi usado. Peça um novo.' : ''
}

/** Explica por que o envio do link falhou; o código ajuda no suporte. */
export function erroDoEnvio(e: { status?: number; code?: string; message?: string }): string {
  if (e.status === 429) return 'Muitos pedidos seguidos. Espere cerca de uma hora, ou use o último link que chegou.'
  if (e.code === 'otp_disabled' || /signups not allowed/i.test(e.message ?? '')) return 'Esse e-mail não tem acesso. Confira se digitou igual ao cadastrado.'
  if (!e.status) return 'Sem resposta do servidor. Confira a internet e tente de novo.'
  return `Não foi possível enviar o link (erro ${e.status}${e.code ? `, ${e.code}` : ''}). Tente mais tarde.`
}
