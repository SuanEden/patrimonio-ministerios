/** Reduz a foto para caber no limite do armazenamento (300 KB) mantendo boa qualidade. */
export const LIMITE_FOTO = 300_000

export async function comprimirFoto(arquivo: File, ladoMax = 1280): Promise<Blob> {
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha uma imagem (JPG, PNG ou WebP).')
  const bmp = await createImageBitmap(arquivo).catch(() => null)
  if (!bmp) throw new Error('Não foi possível ler essa imagem.')
  let escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height))
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bmp.width * escala))
    canvas.height = Math.max(1, Math.round(bmp.height * escala))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Não foi possível preparar a imagem.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    for (const q of [0.82, 0.7, 0.58, 0.46]) {
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', q))
      if (blob && blob.size <= LIMITE_FOTO) {
        bmp.close()
        return blob
      }
    }
    escala *= 0.75
  }
  bmp.close()
  throw new Error('A foto ficou grande demais. Tente outra.')
}
