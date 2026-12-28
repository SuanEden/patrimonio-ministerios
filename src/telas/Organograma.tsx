import { useEffect, useState } from 'react'
import { cliente } from '../lib/dados'
import type { Membro } from '../lib/tipos'

const Caixa = ({ nome, papel }: { nome: string; papel: string }) => (
  <div className="org-caixa"><span className="avatar" aria-hidden="true">{nome.charAt(0).toUpperCase()}</span><span><strong>{nome}</strong><small>{papel}</small></span></div>
)

/** Pastor → líderes → equipe agrupada por área. */
export function Organograma({ membros }: { membros: Membro[] }) {
  const [pastores, setPastores] = useState<string[]>([])
  useEffect(() => {
    let vivo = true
    void Promise.resolve(cliente().rpc('nomes_pastores')).then(({ data }) => { if (vivo && Array.isArray(data)) setPastores(data as string[]) }).catch(() => undefined)
    return () => { vivo = false }
  }, [])
  const ativos = membros.filter(m => m.ativo)
  const lideres = ativos.filter(m => m.papel === 'admin' && !pastores.includes(m.nome))
  const equipe = ativos.filter(m => m.papel !== 'admin')
  const areas = [...new Set(equipe.map(m => m.area?.trim() || ''))].sort((a, b) => Number(!a) - Number(!b) || a.localeCompare(b))
  return (
    <div className="organograma">
      {pastores.map(p => <Caixa key={p} nome={p} papel="Pastor" />)}
      {lideres.map(m => <Caixa key={m.id} nome={m.nome} papel={m.funcao ? `Líder · ${m.funcao}` : 'Líder do ministério'} />)}
      {areas.map(a => {
        const gente = equipe.filter(m => (m.area?.trim() || '') === a)
        return (
          <section key={a}>
            <h2 className="secao-titulo">{a || (areas.length > 1 ? 'Sem área' : 'Equipe')} · {gente.length}</h2>
            {gente.map(m => <Caixa key={m.id} nome={m.nome} papel={m.funcao || 'Sem função'} />)}
          </section>
        )
      })}
    </div>
  )
}
