import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const ids = { pastor: '1', lider: '2', liderado: '3', outro: '4' }
const uid = (n: string) => `00000000-0000-0000-0000-00000000000${n}`
let db: PGlite, midia: string, louvor: string
const q = <T>(quem: keyof typeof ids, sql: string, p: unknown[] = []) =>
  como(db, uid(ids[quem]), `${quem}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)
const saldo = async (m: string) => Number((await q<{ saldo: string; ministerio_id: string }>('pastor', 'select * from caixa_saldos()')).find(x => x.ministerio_id === m)!.saldo)
const lancar = (quem: keyof typeof ids, tipo: string, valor: number, comp: string | null = null, m = midia) =>
  q<{ id: string }>(quem, `insert into caixa_lancamentos (ministerio_id, tipo, valor_centavos, descricao, comprovante) values ($1, $2, $3, 'Teste', $4) returning id`, [m, tipo, valor, comp])

beforeAll(async () => {
  db = await novoBanco()
  for (const [quem, n] of Object.entries(ids)) await criarUsuario(db, uid(n), `${quem}@exemplo.test`)
  midia = (await q<{ id: string }>('pastor', `select criar_ministerio('Mídia', 'MID', 'Pastor') as id`))[0].id
  louvor = (await q<{ id: string }>('pastor', `select criar_ministerio('Louvor', 'LOU', 'Pastor') as id`))[0].id
  await db.query(`insert into pastores (user_id, nome) values ($1, 'Pastor')`, [uid('1')])
  for (const [quem, m, papel] of [['lider', midia, 'admin'], ['liderado', midia, 'leitor'], ['outro', louvor, 'admin']] as const)
    await db.query(`insert into membros (ministerio_id, user_id, nome, papel) values ($1, $2, $3, $4)`, [m, uid(ids[quem]), quem, papel])
})

describe('tesoureiros', () => {
  const membro = async (n: string) => (await db.query<{ id: string }>('select id from membros where user_id = $1', [uid(n)])).rows[0].id

  it('liderado só mexe no caixa depois de nomeado, e só no do ministério dele', async () => {
    const id = await membro(ids.liderado)
    await expect(lancar('liderado', 'entrada', 100)).rejects.toThrow()
    await expect(q('liderado', 'select definir_tesoureiro($1, true)', [id])).rejects.toThrow('acima')
    await expect(q('outro', 'select definir_tesoureiro($1, true)', [id])).rejects.toThrow('acima')
    await q('lider', 'select definir_tesoureiro($1, true)', [id])
    await lancar('liderado', 'entrada', 100)
    await expect(lancar('liderado', 'entrada', 100, null, louvor)).rejects.toThrow()
    expect(await q('liderado', 'select * from caixa_saldos()')).toHaveLength(1)
    expect(await q('liderado', 'select * from tesoureiros() where eu')).toHaveLength(1)
    await q('lider', 'select definir_tesoureiro($1, false)', [id])
    await expect(lancar('liderado', 'entrada', 100)).rejects.toThrow()
  })

  it('coordenador e tesoureiro estão no mesmo nível: um não muda o outro', async () => {
    const id = await membro(ids.liderado)
    await db.query(`insert into membros (ministerio_id, user_id, nome, papel) values ($1, $2, 'coord', 'editor')`, [midia, uid(ids.outro)])
    await expect(q('outro', 'select definir_tesoureiro($1, true)', [id])).rejects.toThrow('acima')
    await q('lider', 'select definir_tesoureiro($1, true)', [id])
    await expect(q('outro', `update membros set papel = 'editor' where id = $1`, [id])).rejects.toThrow('abaixo')
    await expect(q('outro', 'delete from membros where id = $1', [id])).rejects.toThrow('abaixo')
    await expect(q('outro', 'select conta_para_resetar($1)', [id])).rejects.toThrow('tesoureiro')
    // Cargos se acumulam: vira coordenador e continua tesoureiro.
    await q('lider', `update membros set papel = 'editor' where id = $1`, [id])
    expect(await q('lider', 'select * from tesoureiros() where not geral')).toHaveLength(1)
    await q('lider', `update membros set papel = 'leitor' where id = $1`, [id])
    await q('lider', 'select definir_tesoureiro($1, false)', [id])
  })

  it('o líder acumula cargos em si mesmo; coordenador não mexe nos cargos do líder', async () => {
    const id = await membro(ids.lider)
    await q('lider', 'update membros set coordena = true where id = $1', [id])
    await q('lider', 'select definir_tesoureiro($1, true)', [id])
    await expect(q('outro', 'update membros set coordena = false where id = $1', [id])).rejects.toThrow('abaixo')
    await expect(q('outro', 'select definir_tesoureiro($1, false)', [id])).rejects.toThrow('acima')
    await q('lider', 'select definir_tesoureiro($1, false)', [id])
  })

  it('tesoureiro geral mexe em todos; só a liderança geral nomeia e o líder não troca a senha dele', async () => {
    const id = await membro(ids.liderado)
    await expect(q('lider', 'select definir_tesoureiro_geral($1, true)', [id])).rejects.toThrow('Só o pastor')
    await q('pastor', 'select definir_tesoureiro_geral($1, true)', [id])
    await lancar('liderado', 'entrada', 500, null, louvor)
    expect(await q('liderado', 'select * from caixa_saldos()')).toHaveLength(2)
    await expect(q('lider', 'select conta_para_resetar($1)', [id])).rejects.toThrow('tesoureiro geral')
    // O tesoureiro geral nomeia tesoureiros de qualquer ministério.
    await q('liderado', 'select definir_tesoureiro($1, true)', [await membro(ids.lider)])
    await expect(q('liderado', 'select * from tesoureiros_gerais')).rejects.toThrow()
  })
})
