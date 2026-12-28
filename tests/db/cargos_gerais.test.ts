import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const DONO = '00000000-0000-0000-0000-000000000001', COORD = '00000000-0000-0000-0000-000000000002', PASTOR2 = '00000000-0000-0000-0000-000000000003'
let db: PGlite, m: string
const q = <T>(uid: string, sql: string, p: unknown[] = []) => como(db, uid, `${uid.slice(-1)}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)

beforeAll(async () => {
  db = await novoBanco()
  for (const u of [DONO, COORD, PASTOR2]) await criarUsuario(db, u, `${u.slice(-1)}@exemplo.test`)
  m = (await q<{ id: string }>(DONO, `select criar_ministerio('Mídia', 'MID', 'Dono') as id`))[0].id
  await db.query(`insert into pastores (user_id, nome, email) values ($1, 'Dono', '1@exemplo.test')`, [DONO])
  await q(DONO, `select tornar_pastor('2@exemplo.test', 'coordenador')`)
  await q(DONO, `select tornar_pastor('3@exemplo.test')`)
})

describe('cargos gerais', () => {
  it('o coordenador geral muda qualquer ministério, mas não cria nem apaga', async () => {
    await q(COORD, `insert into membros (ministerio_id, nome, papel) values ($1, 'Nova', 'leitor')`, [m])
    await expect(q(COORD, `select criar_ministerio('Louvor', 'LOU', 'C')`)).rejects.toThrow('Só o pastor')
    await expect(q(COORD, `select apagar_ministerio($1)`, [m])).rejects.toThrow('Só o pastor')
  })
  it('só o primeiro pastor nomeia e tira', async () => {
    for (const u of [COORD, PASTOR2]) {
      await expect(q(u, `select tornar_pastor('3@exemplo.test')`)).rejects.toThrow('primeiro pastor')
      await expect(q(u, `select remover_pastor($1)`, [DONO])).rejects.toThrow('primeiro pastor')
    }
    await expect(q(DONO, `select remover_pastor($1)`, [DONO])).rejects.toThrow('ao menos um')
    await expect(q(DONO, `select tornar_pastor('1@exemplo.test', 'coordenador')`)).rejects.toThrow('próprio cargo')
    await q(DONO, `select remover_pastor($1)`, [COORD])
    expect(await q(COORD, `select * from membros where ministerio_id = $1 and nome <> 'Dono'`, [m])).toEqual([])
  })
  it('mostra quem é quem', async () => {
    expect(await q(PASTOR2, `select cargo, eu from lideranca_geral()`)).toEqual([{ cargo: 'pastor', eu: false }, { cargo: 'pastor', eu: true }])
  })
})
