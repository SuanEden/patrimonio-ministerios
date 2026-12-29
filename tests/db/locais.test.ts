import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const LIDER = '00000000-0000-0000-0000-000000000001', ANA = '00000000-0000-0000-0000-000000000002', FORA = '00000000-0000-0000-0000-000000000003'
let db: PGlite, m: string
const q = <T>(uid: string, sql: string, p: unknown[] = []) => como(db, uid, `${uid.slice(-1)}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)

beforeAll(async () => {
  db = await novoBanco()
  for (const u of [LIDER, ANA, FORA]) await criarUsuario(db, u, `${u.slice(-1)}@exemplo.test`)
  m = (await q<{ id: string }>(LIDER, `select criar_ministerio('Mídia', 'MID', 'Líder') as id`))[0].id
  await q(LIDER, `insert into membros (ministerio_id, nome, email, papel) values ($1, 'Ana', '2@exemplo.test', 'leitor')`, [m])
  await q(ANA, `select aceitar_convites()`)
  await q(LIDER, `insert into locais (ministerio_id, nome) values ($1, 'Templo')`, [m])
  await q(LIDER, `insert into equipamentos (ministerio_id, tipo, codigo, nome, local) values ($1, 'patrimonio', 'MID-0001', 'Microfone', 'Templo')`, [m])
})

describe('locais prontos', () => {
  it('liderado vê, mas não cria nem muda; quem é de fora não vê', async () => {
    expect(await q(ANA, `select nome from locais`)).toEqual([{ nome: 'Templo' }])
    await expect(q(ANA, `insert into locais (ministerio_id, nome) values ($1, 'Altar')`, [m])).rejects.toThrow()
    expect(await q(ANA, `update locais set nome = 'x' returning id`)).toEqual([])
    expect(await q(FORA, `select nome from locais`)).toEqual([])
  })
  it('não repete o nome, nem com outra caixa', async () => {
    await expect(q(LIDER, `insert into locais (ministerio_id, nome) values ($1, 'templo')`, [m])).rejects.toThrow()
  })
  it('renomear troca nos itens; apagar não apaga o local escrito no item', async () => {
    await q(LIDER, `update locais set nome = 'Templo principal' where nome = 'Templo'`)
    expect(await q(LIDER, `select local from equipamentos`)).toEqual([{ local: 'Templo principal' }])
    await q(LIDER, `delete from locais`)
    expect(await q(LIDER, `select local from equipamentos`)).toEqual([{ local: 'Templo principal' }])
  })
})
