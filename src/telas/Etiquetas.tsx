import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { APP_URL } from '../lib/app'
import type { Contexto } from '../lib/contexto'
import { linkDaEtiqueta } from '../lib/etiqueta'
import { Seletor } from './Seletor'

export function Etiquetas({ ctx }: { ctx: Contexto }) {
  const itens = useMemo(() => ctx.equipamentos.filter(e => e.codigo).sort((a, b) => a.codigo!.localeCompare(b.codigo!)), [ctx.equipamentos])
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [qr, setQr] = useState<Record<string, string>>({})
  const [tamanho, setTamanho] = useState<'p' | 'm'>('m')
  const escolhidos = itens.filter(i => marcados.has(i.id))

  useEffect(() => {
    let vivo = true
    void Promise.all(escolhidos.filter(i => !qr[i.codigo!]).map(async i =>
      [i.codigo!, await QRCode.toDataURL(linkDaEtiqueta(i.codigo!, APP_URL), { margin: 1, width: 240, errorCorrectionLevel: 'M' })] as const,
    )).then(novos => { if (vivo && novos.length) setQr(q => ({ ...q, ...Object.fromEntries(novos) })) })
    return () => { vivo = false }
  }, [escolhidos, qr])

  const alternar = (id: string) => setMarcados(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <>
      <div className="no-print">
        <h1>Etiquetas QR</h1>
        <div className="card form-grande">
          <p className="muted">Marque os equipamentos, escolha o tamanho e imprima. O QR abre o equipamento neste app.</p>
          <div className="acoes">
            <button className="btn btn-sec" onClick={() => setMarcados(new Set(itens.map(i => i.id)))} disabled={!itens.length}>Marcar todos</button>
            <button className="btn btn-sec" onClick={() => setMarcados(new Set())} disabled={!marcados.size}>Limpar</button>
            <Seletor aria-label="Tamanho da etiqueta" value={tamanho} onChange={e => setTamanho(e.target.value as 'p' | 'm')}>
              <option value="m">Etiqueta média (4 cm)</option><option value="p">Etiqueta pequena (3 cm)</option>
            </Seletor>
            <button className="btn" disabled={!escolhidos.length} onClick={() => window.print()}>Imprimir {escolhidos.length || ''}</button>
          </div>
          {itens.length === 0 && <p>Nenhum equipamento com etiqueta ainda.</p>}
          <ul className="lista">{itens.map(i => (
            <li key={i.id}><label className="marcar"><input type="checkbox" checked={marcados.has(i.id)} onChange={() => alternar(i.id)} />
              <span><strong>{i.codigo}</strong> · {i.nome}</span></label></li>))}</ul>
        </div>
      </div>
      <div className={`folha folha-${tamanho}`} aria-hidden={!escolhidos.length}>
        {escolhidos.map(i => (
          <figure key={i.id} className="etiqueta">
            {qr[i.codigo!] ? <img src={qr[i.codigo!]} alt={`QR da etiqueta ${i.codigo}`} /> : <span className="muted">…</span>}
            <figcaption><strong>{i.codigo}</strong><small>{ctx.vinculo.ministerio.nome}</small></figcaption>
          </figure>
        ))}
      </div>
    </>
  )
}
