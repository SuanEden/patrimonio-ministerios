import { useEffect, useState } from 'react'
import { baixarJson, juntarCopia } from '../lib/copia'
import { cliente } from '../lib/dados'
import { diaHora } from '../lib/escalas'

interface Mudanca { id: number; texto: string; autor: string | null; criado_em: string }
interface Geral { cargo: 'pastor' | 'coordenador'; eu: boolean }

/** Em Ajustes: histórico (liderança), cópia de segurança (coordenador geral) e troca de pastor (liderança geral). */
export function Seguranca({ geral, abrirMinisterios }: { geral: boolean; abrirMinisterios: () => void }) {
  const [mudancas, setMudancas] = useState<Mudanca[] | null>(null)
  const [lideres, setLideres] = useState<Geral[]>([])
  const [estado, setEstado] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!geral) return
    void cliente().rpc('lideranca_geral').then(r => setLideres(Array.isArray(r.data) ? r.data as Geral[] : []))
  }, [geral])

  async function ver() {
    if (mudancas) return
    const r = await cliente().from('mudancas').select('id, texto, autor, criado_em').order('criado_em', { ascending: false }).limit(100)
    if (r.error) return setEstado('O histórico ainda não está disponível: falta rodar no Supabase a atualização.')
    setMudancas(Array.isArray(r.data) ? r.data as Mudanca[] : [])
  }
  async function copiar() {
    setOcupado(true); setEstado('Juntando os dados…')
    try {
      const c = await juntarCopia()
      baixarJson(`copia-ministerios-${c.feita_em.slice(0, 10)}.json`, c)
      setEstado(c.falharam.length ? `Cópia baixada, mas faltaram: ${c.falharam.join(', ')}.` : 'Cópia baixada. Guarde em um lugar seguro: ela tem os dados das pessoas.')
    } catch { setEstado('Não foi possível gerar a cópia. Confira a internet.') }
    setOcupado(false)
  }

  const souCoordenador = lideres.some(l => l.eu && l.cargo === 'coordenador')
  const temPastor = lideres.some(l => l.cargo === 'pastor')

  return (
    <>
      <h2 className="secao-titulo menu-grupo">Segurança</h2>
      {estado && <p className="muted" role="status">{estado}</p>}
      <details className="card mudancas" onToggle={e => { if (e.currentTarget.open) void ver() }}>
        <summary>Histórico de mudanças</summary>
        {mudancas?.length === 0 && <p className="muted">Nada registrado ainda.</p>}
        <ul>{mudancas?.map(x => <li key={x.id}>{x.texto}<small>{[diaHora(x.criado_em), x.autor].filter(Boolean).join(' · ')}</small></li>)}</ul>
      </details>
      {geral && <details className="card mudancas">
        <summary>Troca de pastor, passo a passo</summary>
        <p className="muted" role="status">{temPastor ? 'Hoje há pastor no cargo.' : 'Hoje a igreja está sem pastor: o coordenador geral cuida de tudo.'}</p>
        <ol>
          <li>O coordenador geral baixa uma cópia de segurança.</li>
          <li>Em Ministérios, na Liderança geral, o coordenador geral tira o cargo do pastor que saiu.</li>
          <li>Enquanto não chega o novo, o sistema segue normal com o coordenador geral.</li>
          <li>O novo pastor cria a própria conta, com o e-mail dele.</li>
          <li>O coordenador geral dá a ele o cargo de Pastor.</li>
          <li>Confira no histórico se ficou certo.</li>
        </ol>
        <button type="button" className="btn btn-sec" onClick={abrirMinisterios}>Abrir Ministérios</button>
      </details>}
      {souCoordenador && <button type="button" className="btn btn-sec" disabled={ocupado} aria-busy={ocupado} onClick={() => void copiar()}>Baixar cópia de segurança</button>}
    </>
  )
}
