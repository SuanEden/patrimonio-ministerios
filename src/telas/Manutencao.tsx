import { useEffect, useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarAlteracoes, cliente } from '../lib/dados'
import { dataBR, estadoManutencao, nomePrazo } from '../lib/formato'
import { podeSair } from '../lib/guarda'
import { avisar } from '../lib/interacao'
import type { Equipamento } from '../lib/tipos'
import { CampoData } from './Data'
import { Prazos } from './Prazos'

type Feita = { chave: string; data: string; quem: string }

export function Manutencao({ ctx, e, podeMexer, aoMudar }: { ctx: Contexto; e: Equipamento; podeMexer: boolean; aoMudar: () => void }) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [oQue, setOQue] = useState(e.manutencao_o_que ?? '')
  const [feitas, setFeitas] = useState<Feita[]>([])
  const m = estadoManutencao(e)
  const cada = e.manutencao_cada_dias
  const hoje = new Date().toLocaleDateString('en-CA')

  useEffect(() => { setOQue(e.manutencao_o_que ?? '') }, [e.manutencao_o_que])
  useEffect(() => {
    let vivo = true
    void carregarAlteracoes(e.id).then(alts => {
      if (!vivo) return
      setFeitas(alts.flatMap(a => a.tabela === 'equipamentos' && a.acao === 'update' && typeof a.depois?.ultima_manutencao === 'string'
        ? [{ chave: String(a.id), data: a.depois.ultima_manutencao, quem: ctx.membros.find(x => x.user_id === a.usuario)?.nome ?? 'Alguém' }] : [])
        .sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5))
    }).catch(() => undefined)   // a lista é um extra: sem ela a aba continua funcionando
    return () => { vivo = false }
  }, [e, ctx.membros])

  async function gravar(dados: Partial<Equipamento>, mensagem: string) {
    if (!await podeSair()) return   // gravar recarrega a ficha e apagaria o que está digitado em outra aba
    setSalvando(true)
    setErro('')
    const { data, error } = await cliente().from('equipamentos').update(dados).eq('id', e.id).select('id')
    if (error || !data?.length) { setSalvando(false); return setErro('Não foi possível salvar a manutenção.') }
    await ctx.recarregar()
    setSalvando(false)
    aoMudar()
    avisar(mensagem)
  }

  const atraso = m.dias != null && m.dias < 0
  const andou = cada && m.dias != null ? Math.min(1, Math.max(0, (cada - m.dias) / cada)) : 0

  return (
    <section className="card manutencao" aria-label="Manutenção">
      <div className={`manut-topo manut-${m.tipo}`}>
        {m.dias != null && <div className="manut-anel" style={{ ['--andou' as string]: `${andou * 100}%` }}>
          <span><b>{Math.abs(m.dias)}</b>{Math.abs(m.dias) === 1 ? 'dia' : 'dias'}</span></div>}
        <div className="manut-texto">
          <small>{!cada ? 'Manutenção programada' : atraso ? 'Atrasada desde' : 'Próxima manutenção'}</small>
          <strong>{!cada ? 'Não tem' : !m.proxima ? 'Falta a primeira' : m.dias === 0 ? 'É hoje' : dataBR(m.proxima)}</strong>
          {cada && <small>a cada {nomePrazo(cada)}</small>}
        </div>
        {podeMexer && cada && <button type="button" className="manut-feito" disabled={salvando || e.ultima_manutencao === hoje}
          onClick={() => void gravar({ ultima_manutencao: hoje }, 'Manutenção registrada')}>
          {e.ultima_manutencao === hoje ? 'Feita hoje' : 'Fiz a manutenção hoje'}</button>}
      </div>

      {podeMexer && <>
        <p className="manut-rotulo">Repetir a cada</p>
        <Prazos key={String(cada)} valor={cada == null ? '' : String(cada)} travado={salvando}
          escolher={v => { if (v !== String(cada ?? '')) void gravar({ manutencao_cada_dias: v ? Number(v) : null }, v ? 'Prazo salvo' : 'Manutenção desligada') }} />
      </>}

      <div className="manut-campos">
        {podeMexer
          ? <label>Última feita<CampoData value={e.ultima_manutencao ?? ''} onChange={ev => { if (ev.target.value !== (e.ultima_manutencao ?? '')) void gravar({ ultima_manutencao: ev.target.value || null }, 'Data salva') }} /></label>
          : <p><small>Última feita</small>{e.ultima_manutencao ? dataBR(e.ultima_manutencao) : 'nunca marcada'}</p>}
        {e.manutencao_o_que !== undefined && (podeMexer
          ? <label>O que fazer<input maxLength={200} value={oQue} placeholder="ex.: limpar e testar os canais" onChange={ev => setOQue(ev.target.value)} />
              {oQue.trim() !== (e.manutencao_o_que ?? '') && <button type="button" className="btn btn-sec" disabled={salvando} onClick={() => void gravar({ manutencao_o_que: oQue.trim() || null }, 'Anotação salva')}>Salvar anotação</button>}</label>
          : e.manutencao_o_que && <p><small>O que fazer</small>{e.manutencao_o_que}</p>)}
      </div>

      {feitas.length > 0 && <>
        <p className="manut-rotulo">Últimas feitas</p>
        <ul className="manut-feitas">{feitas.map(f => <li key={f.chave}><span>{dataBR(f.data)}</span><span className="muted">{f.quem}</span></li>)}</ul>
      </>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </section>
  )
}
