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
let mesa: string

async function id(sql: string, p: unknown[] = []) {
  return (await db.query<{ id: string }>(sql, p)).rows[0].id
}
const reservar = (equip: string, inicio: string, fim: string, extra = false) =>
  db.query(`insert into reservas (ministerio_id, equipamento_id, titulo, inicio, fim, cancelada) values ($1, $2, 'Culto', $3, $4, $5)`, [midia, equip, inicio, fim, extra])

beforeEach(async () => {
  db = await novoBanco()
  for (const [u, e] of [[SUAN, 'suan'], [LUCAS, 'lucas'], [JOAO, 'joao'], [OUTRO, 'outro']]) await criarUsuario(db, u, `${e}@exemplo.test`)
  midia = await como(db, SUAN, 'suan@exemplo.test', () => id(`select criar_ministerio('Mídia', 'MID', 'Suan') as id`))
  louvor = await como(db, OUTRO, 'outro@exemplo.test', () => id(`select criar_ministerio('Louvor', 'LOU', 'Outro') as id`))
  await como(db, SUAN, 'suan@exemplo.test', async () => {
    await db.query(`insert into membros (ministerio_id, nome, email, papel) values ($1, 'Lucas', 'lucas@exemplo.test', 'editor'), ($1, 'João', 'joao@exemplo.test', 'leitor')`, [midia])
    camera = await id(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'Câmera', 'MID-0001') returning id`, [midia])
    mesa = await id(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'Mesa', 'MID-0002') returning id`, [midia])
  })
  await como(db, LUCAS, 'lucas@exemplo.test', () => db.query('select aceitar_convites()'))
  await como(db, JOAO, 'joao@exemplo.test', () => db.query('select aceitar_convites()'))
})

describe('reservas', () => {
  it('dado período livre, quando reserva, então grava', async () => {
    await como(db, LUCAS, null, () => reservar(camera, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))
    expect((await db.query('select 1 from reservas')).rows).toHaveLength(1)
  })

  it('dado período sobreposto, quando reserva o mesmo equipamento, então é recusado', async () => {
    await como(db, LUCAS, null, () => reservar(camera, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))
    await expect(como(db, LUCAS, null, () => reservar(camera, '2026-12-27T12:00:00Z', '2026-12-27T15:00:00Z'))).rejects.toThrow(/já está reservado/)
  })

  it('dado períodos que apenas se encostam, ou outro equipamento, ou reserva cancelada, então é permitido', async () => {
    await como(db, LUCAS, null, () => reservar(camera, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))
    await como(db, LUCAS, null, () => reservar(camera, '2026-12-27T13:00:00Z', '2026-12-27T15:00:00Z'))
    await como(db, LUCAS, null, () => reservar(mesa, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))
    await como(db, LUCAS, null, () => db.query(`update reservas set cancelada = true where equipamento_id = $1 and fim = '2026-12-27T15:00:00Z'`, [camera]))
    await como(db, LUCAS, null, () => reservar(camera, '2026-12-27T14:00:00Z', '2026-12-27T16:00:00Z'))
    expect((await db.query('select 1 from reservas')).rows).toHaveLength(4)
  })

  it('dado fim antes do início, ou mais de 60 dias, quando grava, então é recusado', async () => {
    await expect(como(db, LUCAS, null, () => reservar(camera, '2026-12-27T13:00:00Z', '2026-12-27T08:00:00Z'))).rejects.toThrow(/depois do início/)
    await expect(como(db, LUCAS, null, () => reservar(camera, '2026-12-01T00:00:00Z', '2027-03-01T00:00:00Z'))).rejects.toThrow(/no máximo 60 dias/)
  })

  it('dado leitor, quando tenta reservar, então é recusado; outro ministério não vê', async () => {
    await expect(como(db, JOAO, null, () => reservar(camera, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))).rejects.toThrow(/row-level security/)
    await como(db, LUCAS, null, () => reservar(camera, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))
    expect((await como(db, OUTRO, null, () => db.query('select * from reservas'))).rows).toHaveLength(0)
  })

  it('dado consumível, quando reserva, então é recusado', async () => {
    const cabo = await como(db, SUAN, null, () => id(`insert into equipamentos (ministerio_id, tipo, nome, quantidade) values ($1, 'consumivel', 'Cabo', 5) returning id`, [midia]))
    await expect(como(db, LUCAS, null, () => reservar(cabo, '2026-12-27T08:00:00Z', '2026-12-27T13:00:00Z'))).rejects.toThrow(/etiqueta/)
  })
})

describe('inventário', () => {
  let inv: string
  beforeEach(async () => {
    inv = await como(db, LUCAS, null, () => id(`insert into inventarios (ministerio_id, nome) values ($1, 'Fim de ano') returning id`, [midia]))
  })
  const conferir = (i: string, e: string, m = midia) =>
    db.query(`insert into inventario_itens (inventario_id, equipamento_id, ministerio_id) values ($1, $2, $3)`, [i, e, m])

  it('dado inventário aberto, quando confere item, então registra; repetir o mesmo é recusado', async () => {
    await como(db, LUCAS, null, () => conferir(inv, camera))
    await expect(como(db, LUCAS, null, () => conferir(inv, camera))).rejects.toThrow(/inventario_itens_pkey/)
  })

  it('dado inventário concluído, quando tenta conferir ou reabrir, então é recusado', async () => {
    await como(db, LUCAS, null, () => db.query(`update inventarios set status = 'concluido' where id = $1`, [inv]))
    expect((await db.query<{ ok: boolean }>(`select concluido_em is not null as ok from inventarios where id = $1`, [inv])).rows[0].ok).toBe(true)
    await expect(como(db, LUCAS, null, () => conferir(inv, mesa))).rejects.toThrow(/concluído/)
    await expect(como(db, LUCAS, null, () => db.query(`update inventarios set status = 'aberto' where id = $1`, [inv]))).rejects.toThrow(/concluído/)
  })

  it('dado item de outro ministério, quando confere, então é recusado', async () => {
    const lira = await como(db, OUTRO, null, () => id(`insert into equipamentos (ministerio_id, nome) values ($1, 'Teclado') returning id`, [louvor]))
    await expect(como(db, LUCAS, null, () => conferir(inv, lira))).rejects.toThrow(/outro ministério/)
  })

  it('dado leitor, quando tenta iniciar ou conferir, então é recusado', async () => {
    await expect(como(db, JOAO, null, () => db.query(`insert into inventarios (ministerio_id, nome) values ($1, 'X')`, [midia]))).rejects.toThrow(/row-level security/)
    await expect(como(db, JOAO, null, () => conferir(inv, camera))).rejects.toThrow(/row-level security/)
  })
})

describe('documentos de orçamento', () => {
  let orc: string
  beforeEach(async () => {
    orc = await como(db, LUCAS, null, () => id(`insert into orcamentos (ministerio_id, nome) values ($1, 'Natal') returning id`, [midia]))
  })
  const doc = (orcamento: string | null, equip: string | null, ministerio = midia) =>
    db.query(`insert into documentos (ministerio_id, orcamento_id, equipamento_id, nome, path, mime, tamanho, criado_por)
              values ($1, $2, $3, 'cotacao.pdf', $4, 'application/pdf', 1000, auth.uid())`, [ministerio, orcamento, equip, `${ministerio}/o-x/cotacao.pdf`])

  it('dado orçamento do ministério, quando anexa cotação, então grava', async () => {
    await como(db, LUCAS, null, () => doc(orc, null))
    expect((await db.query('select 1 from documentos where orcamento_id = $1', [orc])).rows).toHaveLength(1)
  })
  it('dado documento sem dono ou com dois donos, quando grava, então é recusado', async () => {
    await expect(como(db, LUCAS, null, () => doc(null, null))).rejects.toThrow(/documentos_um_dono/)
    await expect(como(db, LUCAS, null, () => doc(orc, camera))).rejects.toThrow(/documentos_um_dono/)
  })
  it('dado orçamento de outro ministério, quando anexa, então é recusado', async () => {
    await expect(como(db, SUAN, null, () => doc(orc, null, louvor))).rejects.toThrow()
  })
})

describe('empréstimo entre ministérios', () => {
  const pedir = (equip = camera) => db.query(
    `insert into emprestimos_ministerios (equipamento_id, origem_id, destino_id, devolucao_prevista, mensagem) values ($1, $2, $3, '2026-12-30', 'Para o ensaio')`, [equip, midia, louvor])
  const andamento = (idEmp: string, status: string) => db.query(`update emprestimos_ministerios set status = $2 where id = $1`, [idEmp, status])
  const marcar = () => como(db, SUAN, null, () => db.query(`update equipamentos set emprestavel = true where id = $1`, [camera]))

  it('dado equipamento não marcado como emprestável, quando pede, então é recusado', async () => {
    await expect(como(db, OUTRO, null, () => pedir())).rejects.toThrow(/não está disponível para empréstimo/)
  })

  it('dado equipamento emprestável, quando outro ministério consulta o catálogo, então vê só dados básicos; o dono não vê o próprio', async () => {
    await marcar()
    const r = await como(db, OUTRO, null, () => db.query<Record<string, unknown>>('select * from catalogo_emprestimo()'))
    expect(r.rows.map(x => x.codigo)).toEqual(['MID-0001'])
    expect(Object.keys(r.rows[0]).sort()).toEqual(['categoria', 'codigo', 'id', 'marca', 'ministerio_id', 'ministerio_nome', 'modelo', 'nome'])
    expect((await como(db, SUAN, null, () => db.query('select * from catalogo_emprestimo()'))).rows).toHaveLength(0)
    expect((await como(db, JOAO, null, () => db.query('select * from catalogo_emprestimo()'))).rows).toHaveLength(0)
  })

  it('dado pedido, quando o dono aprova, então o equipamento sai em retirada e o pedido duplicado é barrado', async () => {
    await marcar()
    const e = await como(db, OUTRO, null, () => id(`insert into emprestimos_ministerios (equipamento_id, origem_id, destino_id, devolucao_prevista) values ($1, $2, $3, '2026-12-30') returning id`, [camera, midia, louvor]))
    await expect(como(db, OUTRO, null, () => pedir())).rejects.toThrow(/emprestimos_ministerios_aberto/)
    await expect(como(db, OUTRO, null, () => andamento(e, 'aprovado'))).rejects.toThrow(/não permitida/)   // destino não aprova
    await como(db, LUCAS, null, () => andamento(e, 'aprovado'))
    expect((await db.query(`select situacao from equipamentos where id = $1`, [camera])).rows[0]).toEqual({ situacao: 'em_uso' })
    const mv = await db.query<{ motivo: string; termo_aceito: boolean }>(`select motivo, termo_aceito from movimentacoes where equipamento_id = $1`, [camera])
    expect(mv.rows).toEqual([{ motivo: 'Empréstimo para Louvor', termo_aceito: true }])
    expect((await como(db, OUTRO, null, () => db.query('select * from catalogo_emprestimo()'))).rows).toHaveLength(0)
  })

  it('dado empréstimo aprovado, quando o dono marca devolvido, então o equipamento fica disponível', async () => {
    await marcar()
    const e = await como(db, OUTRO, null, () => id(`insert into emprestimos_ministerios (equipamento_id, origem_id, destino_id) values ($1, $2, $3) returning id`, [camera, midia, louvor]))
    await como(db, SUAN, null, () => andamento(e, 'aprovado'))
    await como(db, SUAN, null, () => andamento(e, 'devolvido'))
    expect((await db.query(`select situacao from equipamentos where id = $1`, [camera])).rows[0]).toEqual({ situacao: 'disponivel' })
  })

  it('dado pedido pendente, quando o destino cancela ou o dono recusa, então fica registrado e libera novo pedido', async () => {
    await marcar()
    const e = await como(db, OUTRO, null, () => id(`insert into emprestimos_ministerios (equipamento_id, origem_id, destino_id) values ($1, $2, $3) returning id`, [camera, midia, louvor]))
    await como(db, OUTRO, null, () => andamento(e, 'cancelado'))
    await como(db, OUTRO, null, () => pedir())
    expect((await db.query(`select situacao from equipamentos where id = $1`, [camera])).rows[0]).toEqual({ situacao: 'disponivel' })
  })

  it('dado pedido, quando alguém tenta mudar equipamento ou ministério do pedido, então é recusado', async () => {
    await marcar()
    const e = await como(db, OUTRO, null, () => id(`insert into emprestimos_ministerios (equipamento_id, origem_id, destino_id) values ($1, $2, $3) returning id`, [camera, midia, louvor]))
    await expect(como(db, OUTRO, null, () => db.query(`update emprestimos_ministerios set equipamento_id = $2 where id = $1`, [e, mesa]))).rejects.toThrow(/Só o andamento/)
  })

  it('dado terceiro ministério ou leitor, quando consulta pedidos, então não vê', async () => {
    await marcar()
    await como(db, OUTRO, null, () => pedir())
    const terceiro = '00000000-0000-0000-0000-000000000009'
    await criarUsuario(db, terceiro, 'terceiro@exemplo.test')
    await como(db, terceiro, 'terceiro@exemplo.test', () => db.query(`select criar_ministerio('Infantil', 'INF', 'Terceiro')`))
    expect((await como(db, terceiro, null, () => db.query('select * from emprestimos_ministerios'))).rows).toHaveLength(0)
    expect((await como(db, JOAO, null, () => db.query('select * from emprestimos_ministerios'))).rows).toHaveLength(1) // leitor da origem consulta
  })

  it('dado editor sem papel no ministério de destino, quando pede em nome dele, então é recusado', async () => {
    await marcar()
    await expect(como(db, LUCAS, null, () => pedir())).rejects.toThrow()
  })
})
