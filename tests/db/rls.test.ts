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

async function um<T = Record<string, unknown>>(sql: string, p: unknown[] = []) {
  return (await db.query<T>(sql, p)).rows[0]
}

beforeEach(async () => {
  db = await novoBanco()
  await criarUsuario(db, SUAN, 'suan@exemplo.test')
  await criarUsuario(db, LUCAS, 'lucas@exemplo.test')
  await criarUsuario(db, JOAO, 'joao@exemplo.test')
  await criarUsuario(db, OUTRO, 'outro@exemplo.test')
  midia = await como(db, SUAN, 'suan@exemplo.test', async () =>
    (await um<{ id: string }>(`select criar_ministerio('Mídia', 'mid', 'Suan') as id`))!.id)
  louvor = await como(db, OUTRO, 'outro@exemplo.test', async () =>
    (await um<{ id: string }>(`select criar_ministerio('Louvor', 'LOU', 'Outro') as id`))!.id)
  await como(db, SUAN, 'suan@exemplo.test', async () => {
    await db.query(`insert into membros (ministerio_id, nome, email, papel) values ($1, 'Lucas', 'Lucas@Exemplo.test', 'editor'), ($1, 'João', 'joao@exemplo.test', 'leitor')`, [midia])
  })
  await como(db, LUCAS, 'lucas@exemplo.test', () => db.query('select aceitar_convites()'))
  await como(db, JOAO, 'joao@exemplo.test', () => db.query('select aceitar_convites()'))
})

describe('isolamento entre ministérios', () => {
  it('dado membro da Mídia, quando lista ministérios, então só vê a Mídia', async () => {
    const r = await como(db, LUCAS, null, () => db.query<{ sigla: string }>('select sigla from ministerios'))
    expect(r.rows.map(x => x.sigla)).toEqual(['MID'])
  })

  it('dado usuário sem vínculo, quando consulta, então não vê nada', async () => {
    await como(db, SUAN, null, () => db.query(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'Câmera', 'MID-0014')`, [midia]))
    const r = await como(db, OUTRO, null, () => db.query('select * from equipamentos'))
    expect(r.rows).toHaveLength(0)
  })

  it('dado editor da Mídia, quando tenta gravar no Louvor, então é recusado', async () => {
    await expect(como(db, LUCAS, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome) values ($1, 'Teclado')`, [louvor]))).rejects.toThrow()
  })

  it('dado item da Mídia, quando tenta anexar a item do Louvor, então é recusado', async () => {
    const t = await como(db, OUTRO, null, async () =>
      (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome) values ($1, 'Rack') returning id`, [louvor]))!.id)
    await expect(como(db, SUAN, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome, anexado_a) values ($1, 'Lente', $2)`, [midia, t]))).rejects.toThrow()
  })

  it('dado sem login, quando consulta, então não vê nada', async () => {
    const r = await como(db, null, null, () => db.query('select * from membros'))
    expect(r.rows).toHaveLength(0)
  })
})

describe('papéis', () => {
  it('dado leitor, quando tenta cadastrar, então é recusado', async () => {
    await expect(como(db, JOAO, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome) values ($1, 'Cabo')`, [midia]))).rejects.toThrow()
  })

  it('dado editor, quando cadastra, então grava; quando exclui um item, então também pode (ajuda o líder)', async () => {
    await como(db, LUCAS, null, () => db.query(`insert into equipamentos (ministerio_id, nome) values ($1, 'Tripé')`, [midia]))
    await como(db, LUCAS, null, () => db.query(`delete from equipamentos`))
    expect((await um<{ n: number }>('select count(*)::int as n from equipamentos'))!.n).toBe(0)
  })

  it('dado editor (coordenador), quando tenta virar admin, então é recusado', async () => {
    await expect(como(db, LUCAS, null, () => db.query(`update membros set papel = 'admin' where user_id = $1`, [LUCAS]))).rejects.toThrow('abaixo do seu')
    expect((await um<{ papel: string }>('select papel from membros where user_id = $1', [LUCAS]))!.papel).toBe('editor')
  })

  it('dado convite por e-mail com maiúsculas, quando a pessoa entra, então é vinculada', async () => {
    expect((await um<{ user_id: string }>(`select user_id from membros where lower(email) = 'lucas@exemplo.test'`))!.user_id).toBe(LUCAS)
  })
})

describe('etiquetas e anexos', () => {
  it('dado código de outra sigla, quando cadastra, então é recusado', async () => {
    await expect(como(db, SUAN, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'X', 'LOU-0001')`, [midia]))).rejects.toThrow(/sigla/)
  })

  it('dado código repetido no ministério, quando cadastra, então é recusado', async () => {
    await como(db, SUAN, null, () => db.query(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'A', 'MID-0001')`, [midia]))
    await expect(como(db, SUAN, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'B', 'MID-0001')`, [midia]))).rejects.toThrow()
  })

  it('dado etiquetas até MID-0100, quando pede a próxima, então recebe MID-0101', async () => {
    await como(db, SUAN, null, () => db.query(`insert into equipamentos (ministerio_id, nome, codigo) values ($1, 'A', 'MID-0100')`, [midia]))
    const r = await como(db, LUCAS, null, () => um<{ p: string }>('select proxima_etiqueta($1) as p', [midia]))
    expect(r!.p).toBe('MID-0101')
  })

  it('dado item anexado, quando tenta anexar outro a ele, então é recusado (um nível)', async () => {
    await como(db, SUAN, null, async () => {
      const kit = (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome) values ($1, 'Kit') returning id`, [midia]))!.id
      const cam = (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome, anexado_a) values ($1, 'Câmera', $2) returning id`, [midia, kit]))!.id
      await expect(db.query(`insert into equipamentos (ministerio_id, nome, anexado_a) values ($1, 'Lente', $2)`, [midia, cam])).rejects.toThrow(/um nível/)
    })
  })

  it('dado patrimônio, quando quantidade > 1, então é recusado', async () => {
    await expect(como(db, SUAN, null, () =>
      db.query(`insert into equipamentos (ministerio_id, nome, quantidade) values ($1, 'Mic', 2)`, [midia]))).rejects.toThrow()
  })
})

describe('movimentações', () => {
  it('dado kit disponível, quando retira e devolve, então kit e anexos mudam juntos', async () => {
    await como(db, LUCAS, null, async () => {
      const kit = (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome) values ($1, 'Kit') returning id`, [midia]))!.id
      await db.query(`insert into equipamentos (ministerio_id, nome, anexado_a) values ($1, 'Lente', $2)`, [midia, kit])
      const membro = (await um<{ id: string }>(`select id from membros where user_id = $1`, [LUCAS]))!.id
      await db.query(`insert into movimentacoes (ministerio_id, equipamento_id, tipo, membro_id, termo_aceito, foto_path) values ($1, $2, 'retirada', $3, true, $4)`, [midia, kit, membro, `${midia}/mov/a.jpg`])
      let s = await db.query<{ situacao: string }>('select situacao from equipamentos order by nome')
      expect(s.rows.map(r => r.situacao)).toEqual(['em_uso', 'em_uso'])
      await expect(db.query(`insert into movimentacoes (ministerio_id, equipamento_id, tipo) values ($1, $2, 'retirada')`, [midia, kit])).rejects.toThrow(/disponível/)
      await db.query(`insert into movimentacoes (ministerio_id, equipamento_id, tipo) values ($1, $2, 'devolucao')`, [midia, kit])
      s = await db.query<{ situacao: string }>('select situacao from equipamentos order by nome')
      expect(s.rows.map(r => r.situacao)).toEqual(['disponivel', 'disponivel'])
    })
  })

  it('dado consumível com 8, quando saem 6 e depois 3, então fica 2 e a segunda é recusada', async () => {
    await como(db, LUCAS, null, async () => {
      const cabo = (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome, tipo, quantidade) values ($1, 'Cabo XLR', 'consumivel', 8) returning id`, [midia]))!.id
      await db.query(`insert into movimentacoes (ministerio_id, equipamento_id, tipo, quantidade) values ($1, $2, 'saida', 6)`, [midia, cabo])
      await expect(db.query(`insert into movimentacoes (ministerio_id, equipamento_id, tipo, quantidade) values ($1, $2, 'saida', 3)`, [midia, cabo])).rejects.toThrow(/insuficiente/)
      expect((await um<{ quantidade: number }>('select quantidade from equipamentos where id = $1', [cabo]))!.quantidade).toBe(2)
    })
  })

  it('dado leitor, quando tenta retirar, então é recusado', async () => {
    const id = await como(db, SUAN, null, async () =>
      (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome) values ($1, 'Mic') returning id`, [midia]))!.id)
    await expect(como(db, JOAO, null, () =>
      db.query(`insert into movimentacoes (ministerio_id, equipamento_id, tipo) values ($1, $2, 'retirada')`, [midia, id]))).rejects.toThrow()
  })
})

describe('orçamentos', () => {
  it('dado item de estoque de outro ministério, quando adiciona ao orçamento, então é recusado', async () => {
    const teclado = await como(db, OUTRO, null, async () =>
      (await um<{ id: string }>(`insert into equipamentos (ministerio_id, nome) values ($1, 'Teclado') returning id`, [louvor]))!.id)
    await como(db, SUAN, null, async () => {
      const o = (await um<{ id: string }>(`insert into orcamentos (ministerio_id, nome) values ($1, 'Transmissão') returning id`, [midia]))!.id
      await expect(db.query(`insert into orcamento_itens (orcamento_id, ministerio_id, origem, equipamento_id, descricao) values ($1, $2, 'estoque', $3, 'Teclado')`, [o, midia, teclado])).rejects.toThrow()
    })
  })
})
