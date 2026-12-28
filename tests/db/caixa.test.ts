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

describe('caixa', () => {
  it('só líder (e acima) vê e lança; gasto exige comprovante', async () => {
    await lancar('lider', 'entrada', 80000)
    await expect(lancar('lider', 'gasto', 100)).rejects.toThrow('comprovante')
    await expect(lancar('lider', 'repasse_entrada', 100)).rejects.toThrow('botão próprio')
    await expect(lancar('liderado', 'entrada', 100)).rejects.toThrow()
    await lancar('lider', 'gasto', 8900, `${midia}/caixa/a.jpg`)
    expect(await q('liderado', 'select * from caixa_lancamentos')).toEqual([])
    expect(await q('outro', 'select * from caixa_lancamentos')).toEqual([])
    expect(await q('liderado', 'select * from caixa_saldos()')).toEqual([])
    expect(await saldo(midia)).toBe(71100)
  })
  it('lançamento não se altera nem se apaga', async () => {
    await expect(q('lider', 'update caixa_lancamentos set valor_centavos = 1')).rejects.toThrow()
    await expect(q('pastor', 'delete from caixa_lancamentos')).rejects.toThrow()
  })
  it('repasse entra nos dois e o acerto desfaz os dois', async () => {
    await expect(q('lider', 'select caixa_repassar($1, $2, 999999, $3)', [midia, louvor, 'x'])).rejects.toThrow('não tem esse valor')
    await expect(q('outro', 'select caixa_repassar($1, $2, 100, $3)', [midia, louvor, 'x'])).rejects.toThrow('Só o líder')
    await q('lider', 'select caixa_repassar($1, $2, 15000, $3)', [midia, louvor, 'cordas'])
    expect([await saldo(midia), await saldo(louvor)]).toEqual([56100, 15000])
    const chegou = (await q<{ id: string }>('outro', `select id from caixa_lancamentos where tipo = 'repasse_entrada'`))[0].id
    await expect(q('outro', 'select caixa_acertar($1)', [chegou])).rejects.toThrow('Quem repassou')
    const saiu = (await q<{ id: string }>('lider', `select id from caixa_lancamentos where tipo = 'repasse_saida'`))[0].id
    await q('lider', 'select caixa_acertar($1)', [saiu])
    expect([await saldo(midia), await saldo(louvor)]).toEqual([71100, 0])
    await expect(q('lider', 'select caixa_acertar($1)', [saiu])).rejects.toThrow('já foi desfeito')
  })
  it('ministério com caixa não é apagado', async () => {
    await expect(q('pastor', 'select apagar_ministerio($1)', [louvor])).rejects.toThrow('caixa')
  })
})
