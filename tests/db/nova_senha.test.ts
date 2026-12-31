import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const uid = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const [DONO, COORD, LIDER, LIDERADO, DOIS, OUTRO] = [1, 2, 3, 4, 5, 6].map(uid)
let db: PGlite, midia: string, louvor: string
const linha: Record<string, string> = {}
const pedir = (quem: string, alvo: string) => como(db, quem, `${quem.slice(-1)}@exemplo.test`, async () =>
  (await db.query<{ c: string }>('select conta_para_resetar($1) as c', [linha[alvo]])).rows[0].c)

beforeAll(async () => {
  db = await novoBanco()
  for (let n = 1; n <= 6; n++) await criarUsuario(db, uid(n), `${n}@exemplo.test`)
  const criar = (nome: string, sigla: string) => como(db, DONO, '1@exemplo.test', async () => (await db.query<{ id: string }>('select criar_ministerio($1, $2, $3) as id', [nome, sigla, 'Dono'])).rows[0].id)
  midia = await criar('Mídia', 'MID'); louvor = await criar('Louvor', 'LOU')
  await db.query(`insert into pastores (user_id, nome, cargo) values ($1, 'Dono', 'pastor'), ($2, 'Coord', 'coordenador')`, [DONO, COORD])
  const por = async (chave: string, m: string, user: string | null, papel: string, email: string | null = null) => {
    linha[chave] = (await db.query<{ id: string }>('insert into membros (ministerio_id, user_id, nome, email, papel) values ($1, $2, $3, $4, $5) returning id', [m, user, chave, email, papel])).rows[0].id
  }
  await por('lider', midia, LIDER, 'admin'); await por('liderado', midia, null, 'leitor', '4@exemplo.test')
  await por('dois', midia, DOIS, 'leitor'); await por('dois-louvor', louvor, DOIS, 'leitor'); await por('coord', midia, COORD, 'leitor')
  await por('outro', louvor, OUTRO, 'leitor'); await por('sem', midia, null, 'leitor')
})

describe('nova senha', () => {
  it('o líder troca a de quem é só do ministério dele', async () => {
    expect(await pedir(LIDER, 'liderado')).toBe(LIDERADO)
  })
  it('o líder não alcança outro ministério, pastor, a si mesmo nem quem não tem conta', async () => {
    await expect(pedir(LIDER, 'dois')).rejects.toThrow('peça ao pastor')
    await expect(pedir(LIDER, 'outro')).rejects.toThrow('Só o líder, o coordenador')
    await expect(pedir(LIDER, 'coord')).rejects.toThrow('liderança geral')
    await expect(pedir(LIDER, 'lider')).rejects.toThrow('própria senha')
    await expect(pedir(LIDER, 'sem')).rejects.toThrow('não tem conta')
    await expect(pedir(LIDERADO, 'dois')).rejects.toThrow('Só o líder, o coordenador')
  })
  it('a liderança geral alcança os ministérios; só o dono alcança outro da liderança', async () => {
    expect(await pedir(COORD, 'dois')).toBe(DOIS)
    expect(await pedir(DONO, 'coord')).toBe(COORD)
    await db.query(`insert into membros (ministerio_id, user_id, nome, papel) values ($1, $2, 'dono-m', 'leitor') on conflict do nothing`, [louvor, DONO])
    linha['dono-m'] = (await db.query<{ id: string }>(`select id from membros where user_id = $1 and ministerio_id = $2`, [DONO, midia])).rows[0].id
    await expect(pedir(COORD, 'dono-m')).rejects.toThrow('senha de um pastor')
  })
})
