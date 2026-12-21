import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Documento, Equipamento } from './tipos'
import { nomeSeguro } from './formato'

export function cliente(): SupabaseClient {
  if (!supabase) throw new Error('Supabase não configurado')
  return supabase
}

const COLUNAS =
  'id, ministerio_id, tipo, codigo, nome, categoria, marca, modelo, numero_serie, conservacao, situacao, local, anexado_a, quantidade, quantidade_minima, valor_centavos, foto_path, link, observacoes, data_compra, garantia_ate'

export async function carregarEquipamentos(ministerioId: string): Promise<Equipamento[]> {
  const { data, error } = await cliente().from('equipamentos').select(COLUNAS)
    .eq('ministerio_id', ministerioId).order('nome').limit(5000)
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

export async function enviarDocumento(
  ministerioId: string, equipamentoId: string, arquivo: File, categoria: Documento['categoria'],
): Promise<void> {
  const erro = validarDocumento(arquivo)
  if (erro) throw new Error(erro)
  const path = `${ministerioId}/${equipamentoId}/${crypto.randomUUID()}-${nomeSeguro(arquivo.name)}`
  const c = cliente()
  const { error: e1 } = await c.storage.from('documentos').upload(path, arquivo, { contentType: arquivo.type })
  if (e1) throw e1
  const { error: e2 } = await c.from('documentos').insert({
    ministerio_id: ministerioId, equipamento_id: equipamentoId, nome: arquivo.name.slice(0, 160),
    categoria, path, mime: arquivo.type, tamanho: arquivo.size,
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
