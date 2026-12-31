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

describe('sair de um ministério', () => {
  it('a liderança geral se tira e se coloca de novo; o líder comum não se apaga', async () => {
    const [{ id }] = await q<{ id: string }>(`insert into membros (ministerio_id, user_id, nome, papel) values ($1, $2, 'Lider', 'leitor') returning id`, [midia, '00000000-0000-0000-0000-000000000002']).catch(async () =>
      (await db.query<{ id: string }>(`select id from membros where ministerio_id = $1 and user_id = $2`, [midia, ANA])).rows)
    await db.query(`update membros set papel = 'admin', ativo = true where id = $1`, [id])
    const comoAna = await como(db, ANA, '2@exemplo.test', async () => (await db.query(`delete from membros where id = $1 returning id`, [id])).rows)
    expect(comoAna).toEqual([])
    const meu = (await db.query<{ id: string }>(`select id from membros where ministerio_id = $1 and user_id = $2`, [midia, DONO])).rows[0].id
    await db.query(`update membros set papel = 'leitor' where id = $1`, [meu])
    expect(await q(`delete from membros where id = $1 returning id`, [meu])).toHaveLength(1)
    await q(`insert into membros (ministerio_id, user_id, nome, email, papel) values ($1, $2, 'Dono', '1@exemplo.test', 'leitor')`, [midia, DONO])
  })
})
