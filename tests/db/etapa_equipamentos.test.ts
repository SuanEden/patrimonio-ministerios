import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const U = '00000000-0000-0000-0000-000000000001'
let db: PGlite, m: string, membro: string, outro: string, item: string
const q = <T>(sql: string, p: unknown[] = []) => como(db, U, 'a@exemplo.test', async () => (await db.query<T>(sql, p)).rows)
const mover = (tipo: string, extra: { membro?: string; foto?: boolean; local?: string } = {}) =>
  q(`insert into movimentacoes (ministerio_id, equipamento_id, tipo, membro_id, termo_aceito, foto_path, local_destino) values ($1, $2, $3, $4, true, $5, $6)`,
    [m, item, tipo, extra.membro ?? null, extra.foto ? `${m}/mov/a.jpg` : null, extra.local ?? null])

beforeAll(async () => {
  db = await novoBanco()
  await criarUsuario(db, U, 'a@exemplo.test')
  m = (await q<{ id: string }>(`select criar_ministerio('Mídia', 'MID', 'Teste') as id`))[0].id
  membro = (await q<{ id: string }>(`select id from membros where ministerio_id = $1`, [m]))[0].id
  outro = (await q<{ id: string }>(`insert into membros (ministerio_id, nome, papel) values ($1, 'Outra', 'leitor') returning id`, [m]))[0].id
  item = (await q<{ id: string }>(`insert into equipamentos (ministerio_id, tipo, codigo, nome, origem, doador, limpeza_cada_dias) values ($1, 'patrimonio', 'MID-0001', 'Projetor', 'doado', 'Família', 30) returning id`, [m]))[0].id
})

describe('etapa 2: empréstimo com foto e repasse', () => {
  it('não empresta sem foto e não repassa item que está guardado', async () => {
    await expect(mover('retirada', { membro })).rejects.toThrow('foto')
    await expect(mover('repasse', { membro: outro, foto: true })).rejects.toThrow('não está em uso')
  })
  it('repassa exigindo pessoa e foto, e mostra com quem está agora', async () => {
    await mover('retirada', { membro, foto: true, local: 'Sala dos Jovens' })
    await expect(mover('repasse', { foto: true })).rejects.toThrow('para quem')
    await expect(mover('repasse', { membro: outro })).rejects.toThrow('foto')
    await mover('repasse', { membro: outro, foto: true, local: 'Templo' })
    expect(await q(`select membro_id, local_destino from emprestimos_abertos`)).toEqual([{ membro_id: outro, local_destino: 'Templo' }])
    await mover('devolucao')
    expect(await q(`select 1 from emprestimos_abertos`)).toEqual([])
  })
  it('aceita termo de doação como documento', async () => {
    await q(`insert into documentos (ministerio_id, equipamento_id, nome, categoria, path, mime, tamanho) values ($1, $2, 'termo', 'termo_doacao', $3, 'application/pdf', 10)`, [m, item, `${m}/x/termo.pdf`])
  })
})
