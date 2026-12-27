import { describe, expect, it } from 'vitest'
import { erroDoEnvio, erroDoLink, lerAcesso } from './acesso'

const link = 'https://exemplo.supabase.co/auth/v1/verify?token=abc123_-DEF&type=magiclink&redirect_to=https://exemplo.test/'

describe('acesso colado do e-mail', () => {
  it('aceita o link, inclusive embrulhado por leitor de e-mail', () => {
    expect(lerAcesso(` ${link} `)).toEqual({ token_hash: 'abc123_-DEF' })
    expect(lerAcesso(`https://www.google.com/url?q=${encodeURIComponent(link)}&sa=D`)).toEqual({ token_hash: 'abc123_-DEF' })
  })
  it('aceita o código numérico', () => {
    expect(lerAcesso('123 456')).toEqual({ token: '123456' })
  })
  it('recusa outra coisa', () => {
    expect(lerAcesso('https://exemplo.test/')).toBeNull()
    expect(lerAcesso('100%')).toBeNull()
  })
  it('explica por que o envio falhou', () => {
    expect(erroDoEnvio({ status: 422, code: 'otp_disabled' })).toContain('não tem acesso')
    expect(erroDoEnvio({ status: 429 })).toContain('Espere')
    expect(erroDoEnvio({ status: 0 })).toContain('Sem resposta')
    expect(erroDoEnvio({ status: 500, code: 'unexpected_failure' })).toContain('erro 500, unexpected_failure')
  })
  it('explica link vencido', () => {
    expect(erroDoLink('#error=access_denied&error_code=otp_expired')).toContain('venceu')
    expect(erroDoLink('#access_token=x')).toBe('')
  })
})
