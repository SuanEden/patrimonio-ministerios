import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const LIDER = '00000000-0000-0000-0000-000000000001', ANA = '00000000-0000-0000-0000-000000000002'
let db: PGlite, m: string
const q = <T>(uid: string, sql: string, p: unknown[] = []) => como(db, uid, `${uid.slice(-1)}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)

beforeAll(async () => {
  db = await novoBanco()
  for (const u of [LIDER, ANA]) await criarUsuario(db, u, `${u.slice(-1)}@exemplo.test`)
  m = (await q<{ id: string }>(LIDER, `select criar_ministerio('Louvor', 'LOU', 'Líder') as id`))[0].id
  await q(LIDER, `insert into membros (ministerio_id, nome, email, papel) values ($1, 'Ana', '2@exemplo.test', 'leitor')`, [m])
  await q(ANA, `select aceitar_convites()`)
})

describe('histórico legível', () => {
  it('registra cargo, convidado e mudança de data', async () => {
    await q(LIDER, `update membros set coordena = true where nome = 'Ana'`)
    const ev = (await q<{ id: string }>(LIDER, `insert into eventos (ministerio_id, nome, inicio) values ($1, 'Ensaio', '2027-01-09 18:00-03') returning id`, [m]))[0].id
    await q(LIDER, `update eventos set inicio = '2027-01-10 18:00-03' where id = $1`, [ev])
    await q(LIDER, `insert into evento_nomes (evento_id, ministerio_id, tipo, nome) values ($1, $2, 'convidado', 'Zé')`, [ev, m])
    const t = (await q<{ texto: string }>(LIDER, 'select texto from mudancas order by id')).map(x => x.texto)
    expect(t).toEqual(expect.arrayContaining(['Ana entrou como liderado', 'Ana também é coordenador', 'Ensaio: data mudou de 09/01 18:00 para 10/01 18:00', 'Convidado Zé colocado em Ensaio']))
  })
  it('liderado não lê nem escreve', async () => {
    await q(LIDER, `update membros set coordena = false where nome = 'Ana'`)
    expect(await q(ANA, 'select * from mudancas')).toEqual([])
    await expect(q(ANA, `insert into mudancas (texto) values ('x')`)).rejects.toThrow()
    await expect(q(ANA, `select anotar(null, 'x')`)).rejects.toThrow()
  })
})
