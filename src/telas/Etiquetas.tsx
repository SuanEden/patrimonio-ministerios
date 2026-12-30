import { useEffect, useMemo, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { APP_URL } from '../lib/app'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { linkDaEtiqueta } from '../lib/etiqueta'
import { avisar } from '../lib/interacao'
import { Etiqueta } from './Etiqueta'

/** Folha A4 com 3 colunas e 10 linhas. */
const POR_FOLHA = 30

export function Etiquetas({ ctx, inicial }: { ctx: Contexto; inicial?: string }) {
  const itens = useMemo(() => ctx.equipamentos.filter(e => e.codigo).sort((a, b) => a.codigo!.localeCompare(b.codigo!)), [ctx.equipamentos])
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(inicial ? [inicial] : []))
  const [qr, setQr] = useState<Record<string, string>>({})
  const [unidade, setUnidade] = useState('')
  const [salva, setSalva] = useState('')
  const [erro, setErro] = useState('')
  const escolhidos = useMemo(() => itens.filter(i => marcados.has(i.id)), [itens, marcados])
  const folhas = Array.from({ length: Math.ceil(escolhidos.length / POR_FOLHA) }, (_, n) => escolhidos.slice(n * POR_FOLHA, (n + 1) * POR_FOLHA))
  const ministerio = ctx.vinculo.ministerio.nome
  // O exemplo sai com QR mesmo sem nada marcado.
  const exemplo = escolhidos[0] ?? itens[0]
  const comQr = useMemo(() => (escolhidos.length || !exemplo ? escolhidos : [exemplo]), [escolhidos, exemplo])

  useEffect(() => {
    let vivo = true
    void (async () => {
      // Banco sem a atualização: a etiqueta sai sem o nome do topo.
      const { data } = await cliente().from('ajustes').select('nome_etiqueta').maybeSingle()
      const nome = (data as { nome_etiqueta?: string | null } | null)?.nome_etiqueta ?? ''
      if (vivo) { setUnidade(nome); setSalva(nome) }
    })()
    return () => { vivo = false }
  }, [])

  useEffect(() => {
    let vivo = true
    void Promise.all(comQr.filter(i => !qr[i.codigo!]).map(async i =>
      [i.codigo!, await QRCode.toDataURL(linkDaEtiqueta(i.codigo!, APP_URL), { margin: 1, width: 480, errorCorrectionLevel: 'M' })] as const,
    )).then(novos => { if (vivo && novos.length) setQr(q => ({ ...q, ...Object.fromEntries(novos) })) })
    return () => { vivo = false }
  }, [comQr, qr])

  const alternar = (id: string) => setMarcados(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  async function salvarNome(ev: FormEvent) {
    ev.preventDefault(); setErro('')
    const { data, error } = await cliente().from('ajustes').update({ nome_etiqueta: unidade.trim() || null }).eq('id', true).select('id')
    if (error || !data?.length) return setErro('Não foi possível salvar. O banco precisa da atualização.')
    setSalva(unidade); avisar('Nome salvo')
  }

  return (
    <>
      <div className="no-print">
        <h1>Etiquetas QR</h1>
        <div className="card form-grande">
          <div className="etiqueta-exemplo"><Etiqueta codigo={exemplo?.codigo ?? `${ctx.vinculo.ministerio.sigla}-0001`} ministerio={ministerio} unidade={unidade} qr={exemplo && qr[exemplo.codigo!]} /></div>
          <p className="muted">Padrão 6 × 2,5 cm, 30 por folha A4. Na impressão, use escala 100% e margens "Nenhuma".</p>
          {ctx.vinculo.pastor && <form className="com-botao" onSubmit={e => void salvarNome(e)}>
            <input aria-label="Nome no topo da etiqueta" maxLength={30} placeholder="Nome no topo (ex.: bairro da igreja)" value={unidade} onChange={e => setUnidade(e.target.value)} />
            <button className="btn btn-sec" disabled={unidade === salva}>Salvar nome</button>
          </form>}
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="acoes">
            <button className="btn btn-sec" onClick={() => setMarcados(new Set(itens.map(i => i.id)))} disabled={!itens.length}>Marcar todos</button>
            <button className="btn btn-sec" onClick={() => setMarcados(new Set())} disabled={!marcados.size}>Limpar</button>
            <button className="btn" disabled={!escolhidos.length || escolhidos.some(i => !qr[i.codigo!])} onClick={() => window.print()}>Imprimir {escolhidos.length || ''}</button>
          </div>
          {itens.length === 0 && <p>Nenhum equipamento com etiqueta ainda.</p>}
          <ul className="escolher-etiquetas">{itens.map(i => (
            <li key={i.id}><label className={marcados.has(i.id) ? 'marcada' : undefined}><input type="checkbox" checked={marcados.has(i.id)} onChange={() => alternar(i.id)} />
              <span><strong>{i.codigo}</strong><span className="muted">{i.nome}</span></span></label></li>))}</ul>
        </div>
        {folhas.length > 0 && <section className="card previa" aria-label="Prévia da folha">
          <h2>Prévia da folha</h2>
          <p className="muted">{escolhidos.length} {escolhidos.length === 1 ? 'etiqueta' : 'etiquetas'} em {folhas.length} {folhas.length === 1 ? 'folha' : 'folhas'} A4. Abaixo, a primeira.</p>
          <div className="previa-folha" aria-hidden="true">{folhas[0].map(i => <Etiqueta key={i.id} codigo={i.codigo!} ministerio={ministerio} unidade={unidade} qr={qr[i.codigo!]} />)}</div>
        </section>}
      </div>
      {escolhidos.length > 0 && <style>{'@media print { @page { size: A4; margin: 0; } }'}</style>}
      <div className="folhas" aria-hidden="true">
        {folhas.map((f, n) => (
          <div key={n} className="folha-a4">{f.map(i => <Etiqueta key={i.id} codigo={i.codigo!} ministerio={ministerio} unidade={unidade} qr={qr[i.codigo!]} />)}</div>
        ))}
      </div>
    </>
  )
}
