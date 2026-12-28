import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const uid = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const [PASTOR, LIDER, LIDERADO] = [1, 2, 3].map(uid)
let db: PGlite, m: string
const q = <T>(u: string, sql: string, p: unknown[] = []) => como(db, u, `${u.slice(-1)}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)

beforeAll(async () => {
  db = await novoBanco()
  for (const u of [PASTOR, LIDER, LIDERADO]) await criarUsuario(db, u, `${u.slice(-1)}@exemplo.test`)
  m = (await q<{ id: string }>(PASTOR, `select criar_ministerio('Mídia', 'MID', 'Pastor') as id`))[0].id
  await db.query(`insert into pastores (user_id, nome) values ($1, 'Pastor')`, [PASTOR])
  await db.query(`insert into membros (ministerio_id, user_id, nome, papel) values ($1, $2, 'Lider', 'admin')`, [m, LIDER])
  const mid = (await db.query<{ id: string }>(`insert into membros (ministerio_id, user_id, nome, papel) values ($1, $2, 'Liderado', 'leitor') returning id`, [m, LIDERADO])).rows[0].id
  const ev = (await db.query<{ id: string }>(`insert into eventos (ministerio_id, nome, inicio) values ($1, 'Culto', '2027-01-10 18:00-03') returning id`, [m])).rows[0].id
  await db.query(`insert into escalas (evento_id, ministerio_id, membro_id, funcao) values ($1, $2, $3, 'Câmera')`, [ev, m, mid])
  await db.query(`insert into equipamentos (ministerio_id, nome, limpeza_cada_dias, ultima_limpeza) values ($1, 'Projetor', 30, '2026-12-11'), ($1, 'Lente', 30, '2027-01-05')`, [m])
})

describe('valor do patrimônio', () => {
  it('todos leem e só o pastor muda', async () => {
    await q(LIDER, 'update ajustes set limite_patrimonio_centavos = 500')
    expect(await q(LIDERADO, 'select limite_patrimonio_centavos::int as v from ajustes')).toEqual([{ v: 10000 }])
    await q(PASTOR, 'update ajustes set limite_patrimonio_centavos = 25000')
    expect(await q(LIDERADO, 'select limite_patrimonio_centavos::int as v from ajustes')).toEqual([{ v: 25000 }])
  })
})

describe('avisos no celular', () => {
  const avisos = async (dia: string) => (await db.query<{ user_id: string; titulo: string; corpo: string }>('select user_id, titulo, corpo from avisos_do_dia($1) order by titulo, user_id', [dia])).rows
  it('escala na véspera e no dia, limpeza para o líder no vencimento e de 7 em 7', async () => {
    expect(await avisos('2027-01-09')).toEqual([{ user_id: LIDERADO, titulo: 'Amanhã você está na escala', corpo: 'Culto · 18:00 · Câmera' }])
    expect(await avisos('2027-01-10')).toEqual([
      { user_id: LIDERADO, titulo: 'Hoje você está na escala', corpo: 'Culto · 18:00 · Câmera' },
      { user_id: PASTOR, titulo: 'Limpeza de equipamento', corpo: 'Projetor' },
      { user_id: LIDER, titulo: 'Limpeza de equipamento', corpo: 'Projetor' },
    ])
    expect(await avisos('2027-01-12')).toEqual([])
  })
  it('cada um só vê o próprio aparelho e ninguém lê as chaves', async () => {
    await q(LIDER, `select inscrever_aviso('https://push.example/a', 'k', 'a')`)
    expect(await q(LIDERADO, 'select * from push_inscricoes')).toEqual([])
    await q(LIDERADO, `select inscrever_aviso('https://push.example/a', 'k', 'a')`)
    expect(await q(LIDER, 'select * from push_inscricoes')).toEqual([])
    await expect(q(PASTOR, 'select * from push_config')).rejects.toThrow()
    await expect(q(PASTOR, `select * from avisos_do_dia('2027-01-10')`)).rejects.toThrow()
  })
})
