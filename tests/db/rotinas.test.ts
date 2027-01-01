import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const LIDER = '00000000-0000-0000-0000-000000000001', ANA = '00000000-0000-0000-0000-000000000002', FORA = '00000000-0000-0000-0000-000000000003'
let db: PGlite, m: string
const q = <T>(uid: string, sql: string, p: unknown[] = []) => como(db, uid, `${uid.slice(-1)}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)

beforeAll(async () => {
  db = await novoBanco()
  for (const u of [LIDER, ANA, FORA]) await criarUsuario(db, u, `${u.slice(-1)}@exemplo.test`)
  m = (await q<{ id: string }>(LIDER, `select criar_ministerio('Obreiros', 'OBR', 'Líder') as id`))[0].id
  await q(LIDER, `insert into membros (ministerio_id, nome, email, papel) values ($1, 'Ana', '2@exemplo.test', 'leitor')`, [m])
  await q(ANA, `select aceitar_convites()`)
})

describe('rotinas', () => {
  it('ocorrência é anotada pela equipe e lida só pela liderança', async () => {
    await q(ANA, `insert into registros (ministerio_id, tipo, texto) values ($1, 'ocorrencia', 'Porta emperrada')`, [m])
    expect(await q(ANA, 'select * from registros')).toEqual([])
    expect(await q(LIDER, 'select autor from registros')).toEqual([{ autor: 'Ana' }])
    await expect(q(FORA, `insert into registros (ministerio_id, tipo, texto) values ($1, 'ocorrencia', 'x')`, [m])).rejects.toThrow()
  })
  it('a equipe marca a conferência, mas não muda o texto', async () => {
    const id = (await q<{ id: string }>(LIDER, `insert into registros (ministerio_id, tipo, texto) values ($1, 'conferencia', 'Som') returning id`, [m]))[0].id
    await q(ANA, `select marcar_registro($1, current_date)`, [id])
    expect(await q(ANA, `update registros set texto = 'x' where id = $1 returning id`, [id])).toEqual([])
    await expect(q(FORA, `select marcar_registro($1, null)`, [id])).rejects.toThrow()
    await expect(q(ANA, `insert into registros (ministerio_id, tipo, texto) values ($1, 'visita', 'x')`, [m])).rejects.toThrow()
  })
  it('recolhimentos não aparecem para quem não é do Financeiro', async () => {
    expect(await q(ANA, 'select * from recolhimentos()')).toEqual([])
  })
})
