import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Reserva, Alteracao, Documento, Emprestimo, Equipamento, Membro, Movimentacao, TipoMovimentacao, Conservacao } from './tipos'
import { nomeSeguro } from './formato'
import type { Evento } from './escalas'

export function cliente(): SupabaseClient {
  if (!supabase) throw new Error('Supabase não configurado')
  return supabase
}

const COLUNAS =
  'id, ministerio_id, tipo, codigo, nome, categoria, marca, modelo, numero_serie, conservacao, situacao, local, anexado_a, quantidade, quantidade_minima, valor_centavos, foto_path, link, observacoes, data_compra, garantia_ate, manutencao_cada_dias, ultima_manutencao, emprestavel, criado_em, origem, doador, limpeza_cada_dias, ultima_limpeza'

export async function carregarEquipamentos(ministerioId: string): Promise<Equipamento[]> {
  const buscar = (colunas: string) => cliente().from('equipamentos').select(colunas)
    .eq('ministerio_id', ministerioId).order('nome').limit(5000)
  let { data, error } = await buscar(`${COLUNAS}, no_uso, ponto, manutencao_o_que`)
  if (error && /manutencao_o_que/.test(error.message)) ({ data, error } = await buscar(`${COLUNAS}, no_uso, ponto`))
  if (error && /ponto/.test(error.message)) ({ data, error } = await buscar(`${COLUNAS}, no_uso`))
  // Banco ainda sem a coluna de guardado/em uso: segue sem ela, e a opção não aparece.
  if (error && /no_uso/.test(error.message)) ({ data, error } = await buscar(COLUNAS))
  if (error) throw error
  return data as unknown as Equipamento[]
}

export async function carregarDocumentos(equipamentoId: string): Promise<Documento[]> {
  const { data, error } = await cliente().from('documentos')
    .select('id, equipamento_id, nome, categoria, path, mime, tamanho, criado_em')
    .eq('equipamento_id', equipamentoId).order('criado_em', { ascending: false })
  if (error) throw error
  return data as unknown as Documento[]
}

export async function urlAssinada(bucket: 'fotos' | 'documentos', path: string, segundos = 3600): Promise<string | null> {
  const { data, error } = await cliente().storage.from(bucket).createSignedUrl(path, segundos)
  return error ? null : data.signedUrl
}

export const caminhoFoto = (ministerioId: string, equipamentoId: string) => `${ministerioId}/${equipamentoId}.jpg`

export async function enviarFoto(ministerioId: string, equipamentoId: string, foto: Blob): Promise<string> {
  const path = caminhoFoto(ministerioId, equipamentoId)
  const { error } = await cliente().storage.from('fotos').upload(path, foto, { upsert: true, contentType: foto.type })
  if (error) throw error
  return path
}

export const TIPOS_DOCUMENTO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const LIMITE_DOCUMENTO = 5 * 1024 * 1024

export function validarDocumento(arquivo: File): string | null {
  if (!TIPOS_DOCUMENTO.includes(arquivo.type)) return 'Use PDF, JPG, PNG ou WebP.'
  if (arquivo.size > LIMITE_DOCUMENTO) return 'O arquivo passa de 5 MB. Reduza o tamanho e tente de novo.'
  if (arquivo.size === 0) return 'O arquivo está vazio.'
  return null
}

export interface DonoDocumento { equipamentoId?: string; orcamentoId?: string }

export async function carregarDocumentosOrcamento(orcamentoId: string): Promise<Documento[]> {
  const { data, error } = await cliente().from('documentos')
    .select('id, equipamento_id, nome, categoria, path, mime, tamanho, criado_em')
    .eq('orcamento_id', orcamentoId).order('criado_em', { ascending: false })
  if (error) throw error
  return data as unknown as Documento[]
}

export async function enviarDocumento(
  ministerioId: string, dono: DonoDocumento | string, arquivo: File, categoria: Documento['categoria'],
): Promise<void> {
  const d: DonoDocumento = typeof dono === 'string' ? { equipamentoId: dono } : dono
  const erro = validarDocumento(arquivo)
  if (erro) throw new Error(erro)
  const pasta = d.equipamentoId ? d.equipamentoId : `o-${d.orcamentoId}`
  const path = `${ministerioId}/${pasta}/${crypto.randomUUID()}-${nomeSeguro(arquivo.name)}`
  const c = cliente()
  const { error: e1 } = await c.storage.from('documentos').upload(path, arquivo, { contentType: arquivo.type })
  if (e1) throw e1
  const { error: e2 } = await c.from('documentos').insert({
    ministerio_id: ministerioId, equipamento_id: d.equipamentoId ?? null, orcamento_id: d.orcamentoId ?? null,
    nome: arquivo.name.slice(0, 160), categoria, path, mime: arquivo.type, tamanho: arquivo.size,
  })
  if (e2) {
    await c.storage.from('documentos').remove([path])
    throw e2
  }
}

export async function excluirDocumento(d: Documento): Promise<void> {
  const c = cliente()
  const { error } = await c.from('documentos').delete().eq('id', d.id)
  if (error) throw error
  await c.storage.from('documentos').remove([d.path])
}

/** Remove fotos e documentos do armazenamento antes de excluir o equipamento. */
export async function limparArquivos(e: Equipamento): Promise<void> {
  const c = cliente()
  const docs = await carregarDocumentos(e.id)
  if (docs.length) await c.storage.from('documentos').remove(docs.map(d => d.path))
  if (e.foto_path) await c.storage.from('fotos').remove([e.foto_path])
}

export async function carregarMembros(ministerioId: string): Promise<Membro[]> {
  const { data, error } = await cliente().from('membros')
    .select('id, user_id, nome, email, telefone, funcao, area, permissoes, papel, ativo').eq('ministerio_id', ministerioId).order('nome')
  if (error) throw error
  return data as unknown as Membro[]
}

export async function carregarEmprestimos(ministerioId: string): Promise<Emprestimo[]> {
  const { data, error } = await cliente().from('emprestimos_abertos')
    .select('equipamento_id, membro_id, devolucao_prevista, retirado_em, local_destino').eq('ministerio_id', ministerioId)
  if (error) throw error
  return data as unknown as Emprestimo[]
}

export async function carregarMovimentacoes(equipamentoId: string): Promise<Movimentacao[]> {
  const { data, error } = await cliente().from('movimentacoes')
    .select('id, tipo, quantidade, motivo, membro_id, devolucao_prevista, termo_aceito, foto_path, conservacao_apos, criado_por, criado_em, local_destino')
    .eq('equipamento_id', equipamentoId).order('criado_em', { ascending: false }).limit(100)
  if (error) throw error
  return data as unknown as Movimentacao[]
}

export async function carregarAlteracoes(equipamentoId: string): Promise<Alteracao[]> {
  const { data, error } = await cliente().from('historico')
    .select('id, tabela, registro_id, acao, usuario, antes, depois, criado_em')
    .or(`registro_id.eq.${equipamentoId},depois->>equipamento_id.eq.${equipamentoId},antes->>equipamento_id.eq.${equipamentoId}`)
    .order('id', { ascending: false }).limit(100)
  if (error) throw error
  return data as unknown as Alteracao[]
}

export interface NovaMovimentacao {
  ministerioId: string
  equipamentoId: string
  tipo: TipoMovimentacao
  quantidade?: number
  motivo?: string
  membroId?: string
  devolucaoPrevista?: string
  termoAceito?: boolean
  conservacaoApos?: Conservacao
  foto?: Blob
  localDestino?: string
}

export async function registrarMovimentacao(n: NovaMovimentacao): Promise<void> {
  const c = cliente()
  let fotoPath: string | null = null
  if (n.foto) {
    fotoPath = `${n.ministerioId}/mov/${crypto.randomUUID()}.jpg`
    const { error } = await c.storage.from('fotos').upload(fotoPath, n.foto, { contentType: n.foto.type })
    if (error) throw new Error('Não foi possível enviar a foto.')
  }
  const { error } = await c.from('movimentacoes').insert({
    ministerio_id: n.ministerioId, equipamento_id: n.equipamentoId, tipo: n.tipo, quantidade: n.quantidade ?? 1,
    motivo: n.motivo?.trim() || null, membro_id: n.membroId || null, devolucao_prevista: n.devolucaoPrevista || null,
    termo_aceito: n.termoAceito ?? false, conservacao_apos: n.conservacaoApos ?? null, foto_path: fotoPath,
    ...(n.localDestino?.trim() ? { local_destino: n.localDestino.trim() } : {}),
  })
  if (error) {
    if (fotoPath) await c.storage.from('fotos').remove([fotoPath])
    throw error
  }
}

export async function carregarReservas(ministerioId: string): Promise<Reserva[]> {
  const desde = new Date(Date.now() - 24 * 3600e3).toISOString()
  const { data, error } = await cliente().from('reservas')
    .select('id, equipamento_id, titulo, inicio, fim, membro_id, cancelada')
    .eq('ministerio_id', ministerioId).eq('cancelada', false).gte('fim', desde).order('inicio').limit(1000)
  if (error) throw error
  return data as unknown as Reserva[]
}

export async function carregarEventos(ministerioId: string): Promise<Evento[]> {
  const desde = new Date(Date.now() - 180 * 864e5).toISOString()
  const { data, error } = await cliente().from('eventos').select('id, nome, inicio, recado, escalas(id, membro_id, funcao)')
    .eq('ministerio_id', ministerioId).gte('inicio', desde).order('inicio').limit(1000)
  if (error) throw error
  return data as unknown as Evento[]
}
