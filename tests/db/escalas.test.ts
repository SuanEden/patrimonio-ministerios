import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { como, criarUsuario, novoBanco } from './harness'

const LIDER = '00000000-0000-0000-0000-000000000001', ANA = '00000000-0000-0000-0000-000000000002', FORA = '00000000-0000-0000-0000-000000000003'
let db: PGlite, m: string, ana: string, audio: string, video: string
const q = <T>(uid: string, sql: string, p: unknown[] = []) => como(db, uid, `${uid.slice(-1)}@exemplo.test`, async () => (await db.query<T>(sql, p)).rows)
const dar = (p: string[]) => q(LIDER, `update membros set permissoes = $2 where id = $1`, [ana, p])
const retirar = (uid: string, item: string) => q(uid, `insert into movimentacoes (ministerio_id, equipamento_id, tipo, termo_aceito, foto_path) values ($1, $2, 'retirada', true, $3)`, [m, item, `${m}/mov/a.jpg`])

beforeAll(async () => {
  db = await novoBanco()
  for (const u of [LIDER, ANA, FORA]) await criarUsuario(db, u, `${u.slice(-1)}@exemplo.test`)
  m = (await q<{ id: string }>(LIDER, `select criar_ministerio('Mídia', 'MID', 'Líder') as id`))[0].id
  await q(LIDER, `insert into membros (ministerio_id, nome, email, papel) values ($1, 'Ana', '2@exemplo.test', 'leitor')`, [m])
  await q(ANA, `select aceitar_convites()`)
  ana = (await q<{ id: string }>(LIDER, `select id from membros where user_id = $1`, [ANA]))[0].id
  const item = async (cod: string, nome: string, cat: string) => (await q<{ id: string }>(LIDER, `insert into equipamentos (ministerio_id, tipo, codigo, nome, categoria) values ($1, 'patrimonio', $2, $3, $4) returning id`, [m, cod, nome, cat]))[0].id
  audio = await item('MID-0001', 'Microfone', 'Áudio')
  video = await item('MID-0002', 'Câmera', 'Vídeo')
  await q(LIDER, `insert into equipamentos (ministerio_id, tipo, codigo, nome, categoria, anexado_a) values ($1, 'patrimonio', 'MID-0003', 'Bateria', 'Acessórios', $2)`, [m, audio])
})

describe('permissão por pessoa', () => {
  it('sem permissão, o liderado só vê', async () => {
    await expect(retirar(ANA, audio)).rejects.toThrow()
    expect(await q(ANA, `update equipamentos set nome = 'x' where id = $1 returning id`, [audio])).toEqual([])
  })
  it('não dá permissão a si mesmo', async () => {
    expect(await q(ANA, `update membros set permissoes = '{equip:*}' where id = $1 returning id`, [ana])).toEqual([])
  })
  it('com permissão de Áudio mexe no áudio e no kit dele, e em mais nada', async () => {
    await dar(['equip:Áudio'])
    expect(await q(ANA, `update equipamentos set nome = 'Microfone 2' where id = $1 returning id`, [audio])).toHaveLength(1)
    expect(await q(ANA, `update equipamentos set nome = 'x' where id = $1 returning id`, [video])).toEqual([])
    await expect(q(ANA, `update equipamentos set categoria = 'Vídeo' where id = $1`, [audio])).rejects.toThrow()
    await expect(retirar(ANA, video)).rejects.toThrow()
    await retirar(ANA, audio)
    expect(await q(LIDER, `select situacao from equipamentos where codigo in ('MID-0001', 'MID-0003')`)).toEqual([{ situacao: 'em_uso' }, { situacao: 'em_uso' }])
    await expect(q(ANA, `insert into orcamentos (ministerio_id, nome) values ($1, 'Teste')`, [m])).rejects.toThrow()
  })
  it('com permissão de orçamentos cria orçamento e item', async () => {
    await dar(['orcamentos'])
    const o = (await q<{ id: string }>(ANA, `insert into orcamentos (ministerio_id, nome) values ($1, 'Teste') returning id`, [m]))[0].id
    await q(ANA, `insert into orcamento_itens (orcamento_id, ministerio_id, origem, descricao) values ($1, $2, 'compra', 'Cabo')`, [o, m])
  })
})

describe('eventos e escalas', () => {
  const evento = (uid: string) => q<{ id: string }>(uid, `insert into eventos (ministerio_id, nome, inicio) values ($1, 'Culto', now()) returning id`, [m])
  it('o liderado só monta escala com permissão, e sempre pode ver', async () => {
    await dar([])
    await expect(evento(ANA)).rejects.toThrow()
    const e = (await evento(LIDER))[0].id
    await q(LIDER, `insert into escalas (evento_id, ministerio_id, membro_id, funcao) values ($1, $2, $3, 'Câmera')`, [e, m, ana])
    expect(await q(ANA, `select funcao from escalas`)).toEqual([{ funcao: 'Câmera' }])
    expect(await q(FORA, `select * from escalas`)).toEqual([])
    await dar(['escalas'])
    await evento(ANA)
  })
  it('não escala pessoa de outro ministério', async () => {
    const outro = (await q<{ id: string }>(FORA, `select criar_ministerio('Louvor', 'LOU', 'Fora') as id`))[0].id
    const pessoa = (await q<{ id: string }>(FORA, `select id from membros where ministerio_id = $1`, [outro]))[0].id
    const e = (await evento(LIDER))[0].id
    await expect(q(LIDER, `insert into escalas (evento_id, ministerio_id, membro_id, funcao) values ($1, $2, $3, 'x')`, [e, m, pessoa])).rejects.toThrow()
  })
})

describe('confirmar presença', () => {
  it('cada um responde só pela própria escala', async () => {
    const ev = (await q<{ id: string }>(LIDER, `insert into eventos (ministerio_id, nome, inicio) values ($1, 'Culto', now()) returning id`, [m]))[0].id
    await expect(q(ANA, 'select responder_escala($1, true)', [ev])).rejects.toThrow('não está nessa escala')
    await q(LIDER, `insert into escalas (evento_id, ministerio_id, membro_id, funcao) values ($1, $2, $3, 'Câmera')`, [ev, m, ana])
    await q(ANA, 'select responder_escala($1, false)', [ev])
    expect(await q(LIDER, 'select resposta from escalas where evento_id = $1', [ev])).toEqual([{ resposta: 'nao' }])
    await expect(q(FORA, 'select responder_escala($1, true)', [ev])).rejects.toThrow()
  })
})

describe('lista, convidado e grupos', () => {
  it('convidado de quem não é líder entra aguardando e só o líder aprova', async () => {
    const ev = (await q<{ id: string }>(LIDER, `insert into eventos (ministerio_id, nome, inicio) values ($1, 'Ensaio', now()) returning id`, [m]))[0].id
    await dar([])
    await expect(q(ANA, `insert into evento_nomes (evento_id, ministerio_id, nome) values ($1, $2, 'Zé')`, [ev, m])).rejects.toThrow()
    await q(ANA, `insert into evento_nomes (evento_id, ministerio_id, tipo, nome, estado) values ($1, $2, 'convidado', 'Carlos', 'ok')`, [ev, m])
    expect(await q(LIDER, 'select estado, pedido_por from evento_nomes where evento_id = $1', [ev])).toEqual([{ estado: 'aguardando', pedido_por: 'Ana' }])
    expect(await q(ANA, `update evento_nomes set estado = 'ok' where evento_id = $1 returning id`, [ev])).toEqual([])
    expect(await q(FORA, 'select * from evento_nomes')).toEqual([])
    await q(LIDER, `update evento_nomes set estado = 'ok' where evento_id = $1`, [ev])
    await q(LIDER, `insert into grupos (ministerio_id, nome, link) values ($1, 'Grupo', 'https://chat.whatsapp.com/abc123')`, [m])
    await expect(q(LIDER, `insert into grupos (ministerio_id, nome, link) values ($1, 'X', 'https://exemplo.test')`, [m])).rejects.toThrow()
    await expect(q(ANA, `insert into grupos (ministerio_id, nome, link) values ($1, 'Y', 'https://chat.whatsapp.com/abc')`, [m])).rejects.toThrow()
  })
})
