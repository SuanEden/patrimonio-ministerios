import { useEffect, useState } from 'react'
import { cliente } from './dados'

/** Endereços temporários das fotos da lista, pedidos todos de uma vez. Sem conexão, fica o desenho. */
export function useMiniaturas(caminhos: (string | null | undefined)[]) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map())
  const chave = [...new Set(caminhos.filter(Boolean) as string[])].sort().join('\n')
  useEffect(() => {
    let vivo = true
    if (!chave) return
    void Promise.resolve().then(() => cliente().storage.from('fotos').createSignedUrls(chave.split('\n'), 3600)).then(({ data }) => {
      if (vivo && data) setUrls(new Map(data.flatMap(d => d.signedUrl && d.path ? [[d.path, d.signedUrl]] : [])))
    }).catch(() => undefined)
    return () => { vivo = false }
  }, [chave])
  return urls
}
