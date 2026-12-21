import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { novoBanco, criarUsuario, como } from './harness'

const SUAN = '00000000-0000-0000-0000-000000000001'
const LEITOR = '00000000-0000-0000-0000-000000000002'
const OUTRO = '00000000-0000-0000-0000-000000000004'

let db: PGlite
let midia: string
let louvor: string
let camera: string

async function id(sql: string, p: unknown[] = []) {
  return (await db.query<{ id: string }>(sql, p)).rows[0].id
}

const doc = (ministerio: string, equip: string, pasta = ministerio, mime = 'application/pdf', tamanho = 120000) =>
  db.query(
    `insert into documentos (ministerio_id, equipamento_id, nome, categoria, path, mime, tamanho, criado_por)
     values ($1, $2, 'Nota fiscal.pdf', 'nota_fiscal', $3, $4, $5, auth.uid())`,
    [ministerio, equip, `${pasta}/${equip}/nf.pdf`, mime, tamanho],
  )

beforeEach(async () => {
  db = await novoBanco()
  for (const [u, e] of [[SUAN, 'suan'], [LEITOR, 'leitor'], [OUTRO, 'outro']]) await criarUsuario(db, u, `${e}@exemplo.test`)
  midia = await como(db, SUAN, 'suan@exemplo.test', () => id(`select criar_ministerio('Mídia', 'MID', 'Suan') as id`))
  louvor = await como(db, OUTRO, 'outro@exemplo.test', () => id(`select criar_ministerio('Louvor', 'LOU', 'Outro') as id`))
  await como(db, SUAN, 'suan@exemplo.test', async () => {
    await db.query(`insert into membros (ministerio_id, nome, email, papel) values ($1, 'Leitor', 'leitor@exemplo.test', 'leitor')`, [midia])
    camera = await id(`insert into equipamentos (ministerio_id, nome, codigo, data_compra, garantia_ate) values ($1, 'Câmera', 'MID-0001', '2026-01-10', '2028-01-10') returning id`, [midia])
  })
  await como(db, LEITOR, 'leitor@exemplo.test', () => db.query('select aceitar_convites()'))
})

describe('garantia', () => {
  it('dado garantia anterior à compra, quando grava, então é recusado', async () => {
    await expect(como(db, SUAN, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome, data_compra, garantia_ate) values ($1, 'X', '2026-05-01', '2026-01-01')`, [midia])))
      .rejects.toThrow(/equipamentos_garantia_check/)
  })
})

describe('documentos', () => {
  it('dado editor, quando anexa documento ao equipamento, então grava e o leitor consegue ver', async () => {
    await como(db, SUAN, null, () => doc(midia, camera))
    const r = await como(db, LEITOR, null, () => db.query('select nome from documentos'))
    expect(r.rows).toHaveLength(1)
  })

  it('dado leitor, quando tenta anexar, então é recusado pela regra de acesso', async () => {
    await expect(como(db, LEITOR, null, () => doc(midia, camera))).rejects.toThrow(/row-level security/)
  })

  it('dado outro ministério, quando consulta, então não vê documentos da Mídia', async () => {
    await como(db, SUAN, null, () => doc(midia, camera))
    const r = await como(db, OUTRO, null, () => db.query('select * from documentos'))
    expect(r.rows).toHaveLength(0)
  })

  it('dado editor da Mídia, quando anexa a equipamento do Louvor, então é recusado', async () => {
    const teclado = await como(db, OUTRO, null, () => id(`insert into equipamentos (ministerio_id, nome) values ($1, 'Teclado') returning id`, [louvor]))
    await expect(como(db, SUAN, null, () => doc(midia, teclado))).rejects.toThrow(/outro ministério/)
  })

  it('dado caminho fora da pasta do ministério, quando grava, então é recusado', async () => {
    await expect(como(db, SUAN, null, () => doc(midia, camera, louvor))).rejects.toThrow(/documentos_check/)
  })

  it('dado tipo de arquivo não permitido, quando grava, então é recusado', async () => {
    await expect(como(db, SUAN, null, () => doc(midia, camera, midia, 'application/x-msdownload'))).rejects.toThrow(/documentos_mime_check/)
  })

  it('dado arquivo maior que 5 MB, quando grava, então é recusado', async () => {
    await expect(como(db, SUAN, null, () => doc(midia, camera, midia, 'application/pdf', 6_000_000))).rejects.toThrow(/documentos_tamanho_check/)
  })

  it('dado equipamento excluído pelo admin, quando consulta, então o registro do documento some junto', async () => {
    await como(db, SUAN, null, () => doc(midia, camera))
    await como(db, SUAN, null, () => db.query('delete from equipamentos where id = $1', [camera]))
    expect((await db.query('select 1 from documentos')).rows).toHaveLength(0)
  })
})
