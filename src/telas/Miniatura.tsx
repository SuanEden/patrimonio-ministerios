import { useState } from 'react'
import { corDe } from '../lib/cores'
import { iconeDe } from '../lib/aparencia'
import { Icone } from '../lib/icones'
import type { Equipamento } from '../lib/tipos'

/** Foto pequena do item; sem foto (ou se ela falhar), o desenho da categoria. */
export function Miniatura({ e, url }: { e: Equipamento; url?: string }) {
  const [falhou, setFalhou] = useState('')
  return (
    <span className="bolinha miniatura" style={{ ['--cat' as string]: corDe(e.categoria) }} aria-hidden="true">
      {url && falhou !== url ? <img src={url} alt="" loading="lazy" onError={() => setFalhou(url)} /> : <Icone nome={iconeDe(e.categoria, e.tipo)} tamanho={20} />}
    </span>
  )
}
