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
  await q(COORD, `select tornar_pastor('3@exemplo.test')`)
})

describe('cargos gerais', () => {
  it('o coordenador geral muda qualquer ministério', async () => {
    await q(COORD, `insert into membros (ministerio_id, nome, papel) values ($1, 'Nova', 'leitor')`, [m])
  })
  it('o pastor só dá o cargo de coordenador geral; o coordenador geral troca o pastor', async () => {
    await expect(q(PASTOR2, `select tornar_pastor('2@exemplo.test')`)).rejects.toThrow('coordenador geral')
    await expect(q(PASTOR2, `select remover_pastor($1)`, [DONO])).rejects.toThrow('coordenador geral')
    await q(COORD, `select remover_pastor($1)`, [PASTOR2])
    // Período sem pastor: o coordenador geral tira o último e continua trabalhando.
    await q(COORD, `select remover_pastor($1)`, [DONO])
    await q(COORD, `insert into membros (ministerio_id, nome, papel) values ($1, 'Sem pastor', 'admin')`, [m])
    await db.query(`delete from membros where nome = 'Sem pastor'`)
    await q(COORD, `select tornar_pastor('3@exemplo.test')`)
    await q(COORD, `select tornar_pastor('1@exemplo.test')`)
    await q(DONO, `select remover_pastor($1)`, [COORD])
    expect(await q(COORD, `select * from membros where ministerio_id = $1 and nome <> 'Dono'`, [m])).toEqual([])
  })
  it('o organograma recebe os cadastros de cada um, sem e-mail', async () => {
    const r = await q<Record<string, unknown>>(DONO, `select * from lideranca_organograma()`)
    expect(Object.keys(r[0])).toEqual(['nome', 'cargo', 'membros'])
  })
  it('mostra quem é quem', async () => {
    const linhas = await q(PASTOR2, `select cargo, eu from lideranca_geral() order by eu`)
    expect(linhas).toEqual([{ cargo: 'pastor', eu: false }, { cargo: 'pastor', eu: true }])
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
  it('o coordenador do ministério só cria, muda e apaga liderado', async () => {
    for (const papel of ['admin', 'editor'])
      await expect(q(ED, `insert into membros (ministerio_id, nome, papel) values ($1, 'Acima', $2)`, [m, papel])).rejects.toThrow()
    await q(ED, `insert into membros (ministerio_id, nome, papel) values ($1, 'Outra', 'leitor')`, [m])
    await expect(q(ED, `update membros set papel = 'editor' where id = $1`, [pessoa])).rejects.toThrow('abaixo do seu')
    await q(ED, `update membros set ativo = false where id = $1`, [pessoa])
    expect(await q(ED, `delete from membros where ministerio_id = $1 and papel = 'admin' returning id`, [m])).toEqual([])
    expect(await q(ED, `delete from membros where id = $1 returning id`, [pessoa])).toHaveLength(1)
  })
  it('o líder cria coordenador e liderado, mas não outro líder', async () => {
    await db.query(`update membros set papel = 'admin' where user_id = $1`, [ED])
    await q(ED, `insert into membros (ministerio_id, nome, papel) values ($1, 'Coord 2', 'editor')`, [m])
    await expect(q(ED, `insert into membros (ministerio_id, nome, papel) values ($1, 'Lider 2', 'admin')`, [m])).rejects.toThrow()
  })
  it('o coordenador geral cria e apaga ministério e dá cargos gerais', async () => {
    await q(DONO, `select tornar_pastor('2@exemplo.test', 'coordenador')`)
    const novo = (await q<{ id: string }>(COORD, `select criar_ministerio('Louvor', 'LOU', 'Coord') as id`))[0].id
    await q(COORD, `select apagar_ministerio($1)`, [novo])
    await q(COORD, `select tornar_pastor('4@exemplo.test', 'coordenador')`)
    await q(COORD, `select remover_pastor($1)`, [ED])
    expect(await q(COORD, `select nome, cargo from nomes_lideranca() where cargo = 'coordenador'`)).toHaveLength(1)
  })
})
