import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { novoBanco, criarUsuario, como } from './harness'

const SUAN = '00000000-0000-0000-0000-000000000001'
const LUCAS = '00000000-0000-0000-0000-000000000002'
const JOAO = '00000000-0000-0000-0000-000000000003'
const OUTRO = '00000000-0000-0000-0000-000000000004'

let db: PGlite
let midia: string
let louvor: string
let camera: string
let membroLucas: string

async function id(sql: string, p: unknown[] = []) {
  return (await db.query<{ id: string }>(sql, p)).rows[0].id
}
const mov = (tipo: string, extra: Record<string, unknown> = {}, equip = camera, ministerio = midia) => {
  const c = { termo_aceito: false, conservacao_apos: null, foto_path: tipo === 'retirada' ? `${ministerio}/mov/antes.jpg` : null, membro_id: null, devolucao_prevista: null, ...extra }
  return db.query(
    `insert into movimentacoes (ministerio_id, equipamento_id, tipo, termo_aceito, conservacao_apos, foto_path, membro_id, devolucao_prevista)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [ministerio, equip, tipo, c.termo_aceito, c.conservacao_apos, c.foto_path, c.membro_id, c.devolucao_prevista])
}

beforeEach(async () => {
  db = await novoBanco()
  for (const [u, e] of [[SUAN, 'suan'], [LUCAS, 'lucas'], [JOAO, 'joao'], [OUTRO, 'outro']]) await criarUsuario(db, u, `${e}@exemplo.test`)
  midia = await como(db, SUAN, 'suan@exemplo.test', () => id(`select criar_ministerio('Mídia', 'MID', 'Suan') as id`))
  louvor = await como(db, OUTRO, 'outro@exemplo.test', () => id(`select criar_ministerio('Louvor', 'LOU', 'Outro') as id`))
  await como(db, SUAN, 'suan@exemplo.test', async () => {
    membroLucas = await id(`insert into membros (ministerio_id, nome, email, papel) values ($1, 'Lucas', 'lucas@exemplo.test', 'editor') returning id`, [midia])
    await db.query(`insert into membros (ministerio_id, nome, email, papel) values ($1, 'João', 'joao@exemplo.test', 'leitor')`, [midia])
    camera = await id(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'Câmera', 'MID-0001') returning id`, [midia])
  })
  await como(db, LUCAS, 'lucas@exemplo.test', () => db.query('select aceitar_convites()'))
  await como(db, JOAO, 'joao@exemplo.test', () => db.query('select aceitar_convites()'))
})

describe('membros', () => {
  it('dado único administrador, quando tenta virar editor, desativar ou sair, então é recusado', async () => {
    const meu = await id(`select id from membros where user_id = $1`, [SUAN])
    await expect(como(db, SUAN, null, () => db.query(`update membros set papel = 'editor' where id = $1`, [meu]))).rejects.toThrow(/ao menos um administrador/)
    await expect(como(db, SUAN, null, () => db.query(`update membros set ativo = false where id = $1`, [meu]))).rejects.toThrow(/ao menos um administrador/)
    // excluir a si mesmo já é barrado pela regra de acesso: nada é apagado
    const r = await como(db, SUAN, null, () => db.query(`delete from membros where id = $1`, [meu]))
    expect(r.affectedRows).toBe(0)
    expect((await db.query(`select 1 from membros where id = $1`, [meu])).rows).toHaveLength(1)
  })

  it('dado segundo administrador, quando o primeiro vira editor, então é permitido', async () => {
    await como(db, SUAN, null, () => db.query(`update membros set papel = 'admin' where id = $1`, [membroLucas]))
    const meu = await id(`select id from membros where user_id = $1`, [SUAN])
    await como(db, SUAN, null, () => db.query(`update membros set papel = 'editor' where id = $1`, [meu]))
    expect((await db.query(`select papel from membros where id = $1`, [meu])).rows[0]).toEqual({ papel: 'editor' })
  })

  it('dado ministério com membros e histórico, quando é excluído, então tudo some sem erro', async () => {
    await db.query('delete from ministerios where id = $1', [midia])
    expect((await db.query('select 1 from membros where ministerio_id = $1', [midia])).rows).toHaveLength(0)
    expect((await db.query('select 1 from historico where ministerio_id = $1 and acao = $2', [midia, 'delete'])).rows).toHaveLength(0)
  })
})

describe('movimentações', () => {
  it('dado patrimônio disponível, quando retira sem aceitar o termo, então é recusado', async () => {
    await expect(como(db, LUCAS, null, () => mov('retirada'))).rejects.toThrow(/termo de responsabilidade/)
  })

  it('dado termo aceito, quando retira, então fica em uso e aparece nos empréstimos em aberto com a data prevista', async () => {
    await como(db, LUCAS, null, () => mov('retirada', { termo_aceito: true, membro_id: membroLucas, devolucao_prevista: '2026-12-30T12:00:00Z' }))
    expect((await db.query(`select situacao from equipamentos where id = $1`, [camera])).rows[0]).toEqual({ situacao: 'em_uso' })
    const r = await como(db, JOAO, null, () => db.query<{ membro_id: string }>('select membro_id from emprestimos_abertos'))
    expect(r.rows).toEqual([{ membro_id: membroLucas }])
  })

  it('dado empréstimo de outro ministério, quando consulta os empréstimos, então não vê', async () => {
    await como(db, LUCAS, null, () => mov('retirada', { termo_aceito: true }))
    const r = await como(db, OUTRO, null, () => db.query('select * from emprestimos_abertos'))
    expect(r.rows).toHaveLength(0)
  })

  it('dado devolução com estado "danificado", quando registra, então disponível e conservação atualizada; some dos empréstimos', async () => {
    await como(db, LUCAS, null, () => mov('retirada', { termo_aceito: true }))
    await como(db, LUCAS, null, () => mov('devolucao', { conservacao_apos: 'danificado', foto_path: `${midia}/mov/x.jpg` }))
    expect((await db.query(`select situacao, conservacao from equipamentos where id = $1`, [camera])).rows[0]).toEqual({ situacao: 'disponivel', conservacao: 'danificado' })
    expect((await db.query('select * from emprestimos_abertos')).rows).toHaveLength(0)
  })

  it('dado foto fora da pasta do ministério, quando registra, então é recusado', async () => {
    await expect(como(db, LUCAS, null, () => mov('manutencao', { foto_path: `${louvor}/mov/x.jpg` }))).rejects.toThrow(/movimentacoes_foto_check/)
  })

  it('dado equipamento em manutenção, quando volta, então a última manutenção vira hoje', async () => {
    await como(db, LUCAS, null, () => mov('manutencao'))
    await como(db, LUCAS, null, () => mov('retorno_manutencao'))
    const r = await db.query<{ ok: boolean }>(`select ultima_manutencao = current_date as ok from equipamentos where id = $1`, [camera])
    expect(r.rows[0].ok).toBe(true)
  })

  it('dado leitor, quando tenta movimentar, então é recusado', async () => {
    await expect(como(db, JOAO, null, () => mov('manutencao'))).rejects.toThrow(/row-level security/)
  })
})

describe('histórico de alterações', () => {
  const hist = () => db.query<{ acao: string; antes: Record<string, unknown> | null; depois: Record<string, unknown>; usuario: string }>(
    `select acao, antes, depois, usuario from historico where registro_id = $1 order by id`, [camera])

  it('dado edição do nome, quando grava, então o histórico guarda só o campo mudado e quem mudou', async () => {
    await como(db, LUCAS, null, () => db.query(`update equipamentos set nome = 'Câmera Sony' where id = $1`, [camera]))
    const h = (await hist()).rows
    expect(h.map(x => x.acao)).toEqual(['insert', 'update'])
    expect(h[1].antes).toEqual({ nome: 'Câmera' })
    expect(h[1].depois).toEqual({ nome: 'Câmera Sony' })
    expect(h[1].usuario).toBe(LUCAS)
  })

  it('dado gravação sem mudança, quando salva, então não gera histórico', async () => {
    await como(db, LUCAS, null, () => db.query(`update equipamentos set nome = nome where id = $1`, [camera]))
    expect((await hist()).rows).toHaveLength(1)
  })

  it('dado equipamento excluído pelo admin, quando consulta, então o histórico registra a exclusão', async () => {
    await como(db, SUAN, null, () => db.query('delete from equipamentos where id = $1', [camera]))
    expect((await hist()).rows.map(x => x.acao)).toEqual(['insert', 'delete'])
  })

  it('dado leitor, quando consulta, então lê; quando tenta gravar ou apagar, então é recusado', async () => {
    expect((await como(db, JOAO, null, () => db.query('select * from historico'))).rows.length).toBeGreaterThan(0)
    await expect(como(db, JOAO, null, () => db.query(`insert into historico (ministerio_id, tabela, registro_id, acao) values ($1, 'x', $2, 'insert')`, [midia, camera]))).rejects.toThrow()
    await expect(como(db, SUAN, null, () => db.query('delete from historico'))).rejects.toThrow()
    await expect(como(db, SUAN, null, () => db.query(`update historico set acao = 'delete'`))).rejects.toThrow()
  })

  it('dado outro ministério, quando consulta, então não vê o histórico da Mídia', async () => {
    const r = await como(db, OUTRO, null, () => db.query('select * from historico where ministerio_id = $1', [midia]))
    expect(r.rows).toHaveLength(0)
  })
})

describe('manutenção programada', () => {
  it('dado intervalo zero ou negativo, quando grava, então é recusado', async () => {
    await expect(como(db, SUAN, null, () => db.query(`update equipamentos set manutencao_cada_dias = 0 where id = $1`, [camera]))).rejects.toThrow(/manutencao_cada_dias/)
  })
})
