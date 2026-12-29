import { cliente, validarDocumento } from './dados'
import { comprimirFoto } from './imagem'

/** Envia a foto ou o PDF do comprovante para a pasta do caixa e devolve o caminho. */
export async function enviarComprovante(ministerio: string, arquivo: File): Promise<string> {
  const pdf = arquivo.type === 'application/pdf'
  const invalido = pdf ? validarDocumento(arquivo) : null
  if (invalido) throw new Error(invalido)
  const caminho = `${ministerio}/caixa/${crypto.randomUUID()}.${pdf ? 'pdf' : 'jpg'}`
  const up = await cliente().storage.from('documentos').upload(caminho, pdf ? arquivo : await comprimirFoto(arquivo), { contentType: pdf ? 'application/pdf' : 'image/jpeg' })
  if (up.error) throw new Error('Não foi possível enviar o comprovante.')
  return caminho
}
