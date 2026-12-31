import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { novoBanco, criarUsuario, como } from './harness'

const PASTOR = '00000000-0000-0000-0000-00000000000a'
const LIDER = '00000000-0000-0000-0000-00000000000b'
const LIDERADO = '00000000-0000-0000-0000-00000000000c'
const FORA = '00000000-0000-0000-0000-00000000000d'

let db: PGlite
let midia: string
let louvor: string

const um = async <T,>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows[0]
const pastor = <T,>(f: () => Promise<T>) => como(db, PASTOR, 'pastor@exemplo.test', f)
const lider = <T,>(f: () => Promise<T>) => como(db, LIDER, 'lider@exemplo.test', f)
const liderado = <T,>(f: () => Promise<T>) => como(db, LIDERADO, 'liderado@exemplo.test', f)
const linhas = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows

beforeEach(async () => {
  db = await novoBanco()
  for (const [id, n] of [[PASTOR, 'pastor'], [LIDER, 'lider'], [LIDERADO, 'liderado'], [FORA, 'fora']]) await criarUsuario(db, id, `${n}@exemplo.test`)
  midia = (await lider(() => um<{ id: string }>(`select criar_ministerio('Mídia', 'MID', 'Líder') as id`))).id
  await db.query(`insert into pastores (user_id, nome) values ($1, 'Pastor')`, [PASTOR])
  louvor = (await pastor(() => um<{ id: string }>(`select criar_ministerio('Louvor', 'LOU', 'Pastor') as id`))).id
  await lider(() => db.query(`insert into membros (ministerio_id, nome, email, papel) values ($1, 'Liderado', 'liderado@exemplo.test', 'leitor')`, [midia]))
  await liderado(() => db.query('select aceitar_convites()'))
  await pastor(() => db.query(`insert into equipamentos (ministerio_id, nome, valor_centavos) values ($1, 'Teclado', 500000)`, [louvor]))
})

describe('pastor', () => {
  it('vê e edita todos os ministérios, mesmo sem ser membro', async () => {
    expect(await pastor(() => linhas('select 1 from ministerios'))).toHaveLength(2)
    await pastor(() => db.query(`insert into equipamentos (ministerio_id, nome) values ($1, 'Câmera')`, [midia]))
    expect(await pastor(() => linhas('select 1 from equipamentos'))).toHaveLength(2)
  })

  it('só ele cria e apaga ministério', async () => {
    await expect(lider(() => db.query(`select criar_ministerio('Novo', 'NOV', 'Líder')`))).rejects.toThrow('Só o pastor')
    await expect(lider(() => db.query('select apagar_ministerio($1)', [midia]))).rejects.toThrow('Só o pastor')
  })

  it('não apaga ministério com equipamentos; apaga o vazio', async () => {
    await expect(pastor(() => db.query('select apagar_ministerio($1)', [louvor]))).rejects.toThrow('ainda tem')
    await pastor(() => db.query('select apagar_ministerio($1)', [midia]))
    expect(await pastor(() => linhas('select 1 from ministerios'))).toHaveLength(1)
  })

  it('o pastor não tira a si mesmo nem cria outro pastor', async () => {
    await expect(lider(() => db.query(`select tornar_pastor('lider@exemplo.test')`))).rejects.toThrow()
    await expect(pastor(() => db.query('select remover_pastor($1)', [PASTOR]))).rejects.toThrow('próprio cargo')
    await expect(pastor(() => db.query(`select tornar_pastor('lider@exemplo.test')`))).rejects.toThrow('coordenador geral')
    await pastor(() => db.query(`select tornar_pastor('Lider@exemplo.test', 'coordenador')`))
    await pastor(() => db.query('select remover_pastor($1)', [LIDER]))
    expect(await pastor(() => linhas('select 1 from pastores'))).toHaveLength(1)
  })

  it('ninguém se torna pastor gravando direto na tabela', async () => {
    await expect(lider(() => db.query(`insert into pastores (user_id, nome) values ($1, 'Eu')`, [LIDER]))).rejects.toThrow()
  })
})

describe('pedido para ver outro ministério', () => {
  it('só mostra itens depois que o líder libera, e sem valores', async () => {
    expect(await liderado(() => linhas('select * from equipamentos'))).toHaveLength(0)
    await liderado(() => db.query('select pedir_acesso($1)', [louvor]))
    expect(await liderado(() => linhas('select * from itens_liberados($1)', [louvor]))).toHaveLength(0)

    const pedido = (await pastor(() => um<{ id: string }>('select id from pedidos_acesso'))).id
    await expect(liderado(() => db.query('select responder_pedido($1, true)', [pedido]))).rejects.toThrow('Só o líder')
    await expect(liderado(() => db.query(`update pedidos_acesso set status = 'liberado'`))).rejects.toThrow()
    await pastor(() => db.query('select responder_pedido($1, true)', [pedido]))

    const itens = await liderado(() => linhas('select * from itens_liberados($1)', [louvor]))
    expect(Object.keys(itens[0] as object)).toEqual(['nome', 'categoria', 'situacao'])
    expect(await liderado(() => linhas('select * from equipamentos'))).toHaveLength(0)
  })

  it('quem não participa de ministério nenhum não lista nem pede', async () => {
    expect(await como(db, FORA, null, () => linhas('select * from outros_ministerios()'))).toHaveLength(0)
    await expect(como(db, FORA, null, () => db.query('select pedir_acesso($1)', [louvor]))).rejects.toThrow()
  })
})
