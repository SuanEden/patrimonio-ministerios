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
  it('o coordenador geral muda qualquer ministério', async () => {
    await q(COORD, `insert into membros (ministerio_id, nome, papel) values ($1, 'Nova', 'leitor')`, [m])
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

describe('coordenadores', () => {
  const ED = '00000000-0000-0000-0000-000000000004'
  let pessoa: string
  beforeAll(async () => {
    await criarUsuario(db, ED, '4@exemplo.test')
    await db.query(`insert into membros (ministerio_id, user_id, nome, email, papel) values ($1, $2, 'Coord', '4@exemplo.test', 'editor')`, [m, ED])
    pessoa = (await db.query<{ id: string }>(`insert into membros (ministerio_id, nome, papel) values ($1, 'Liderado', 'leitor') returning id`, [m])).rows[0].id
  })
  it('o coordenador do ministério ajuda, mas não coloca, apaga nem muda cargo', async () => {
    await q(ED, `update membros set funcao = 'Câmera' where id = $1`, [pessoa])
    await expect(q(ED, `insert into membros (ministerio_id, nome, papel) values ($1, 'Outra', 'leitor')`, [m])).rejects.toThrow()
    expect(await q(ED, `delete from membros where id = $1 returning id`, [pessoa])).toEqual([])
    for (const campo of [`papel = 'admin'`, `ativo = false`, `permissoes = '{equip:*}'`, `email = 'x@exemplo.test'`])
      await expect(q(ED, `update membros set ${campo} where id = $1`, [pessoa])).rejects.toThrow('Só o líder')
  })
  it('o coordenador geral cria e apaga ministério, mas não dá cargos gerais', async () => {
    await q(DONO, `select tornar_pastor('2@exemplo.test', 'coordenador')`)
    const novo = (await q<{ id: string }>(COORD, `select criar_ministerio('Louvor', 'LOU', 'Coord') as id`))[0].id
    await q(COORD, `select apagar_ministerio($1)`, [novo])
    await expect(q(COORD, `select tornar_pastor('4@exemplo.test')`)).rejects.toThrow('primeiro pastor')
  })
})
