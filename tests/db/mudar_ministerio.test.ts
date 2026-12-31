import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const DONO = '00000000-0000-0000-0000-000000000001', ANA = '00000000-0000-0000-0000-000000000002'
let db: PGlite, midia: string, louvor: string
const q = <T>(sql: string, p: unknown[] = []) => como(db, DONO, '1@exemplo.test', async () => (await db.query<T>(sql, p)).rows)

beforeAll(async () => {
  db = await novoBanco()
  await criarUsuario(db, DONO, '1@exemplo.test'); await criarUsuario(db, ANA, '2@exemplo.test')
  const criar = async (n: string, s: string) => (await q<{ id: string }>(`select criar_ministerio($1, $2, 'Dono') as id`, [n, s]))[0].id
  midia = await criar('Mídia', 'MID'); louvor = await criar('Louvor', 'LOU')
  await db.query(`insert into pastores (user_id, nome, email, cargo) values ($1, 'Dono', '1@exemplo.test', 'coordenador')`, [DONO])
})

describe('mudar de ministério', () => {
  it('a liderança geral cadastra no destino, já ligado à conta, e desativa na origem', async () => {
    const [{ id }] = await q<{ id: string }>(`insert into membros (ministerio_id, user_id, nome, email, papel) values ($1, $2, 'Ana', '2@exemplo.test', 'editor') returning id`, [midia, ANA])
    await q(`insert into membros (ministerio_id, user_id, nome, email, papel, ativo) values ($1, $2, 'Ana', '2@exemplo.test', 'editor', true)`, [louvor, ANA])
    await q(`update membros set ativo = false where id = $1`, [id])
    const r = await db.query<{ ativo: boolean }>(`select ativo from membros where user_id = $1 order by ativo`, [ANA])
    expect(r.rows.map(x => x.ativo)).toEqual([false, true])
  })
})
