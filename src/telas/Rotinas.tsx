import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { diaHora } from '../lib/escalas'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { linkWhatsApp } from '../lib/orcamento'
import { secoesDe, sugestoes, validade, type Registro, type TipoRegistro } from '../lib/rotinas'

const SECOES: Record<Exclude<TipoRegistro, 'aviso'>, { titulo: string; novo: string; vazio: string; detalhe?: string; data?: string }> = {
  conferencia: { titulo: 'Conferência antes do culto', novo: 'Item para conferir', vazio: 'Nenhum item ainda.' },
  compra: { titulo: 'Lista de compras', novo: 'O que comprar', vazio: 'Nada para comprar.', detalhe: 'Quantidade' },
  validade: { titulo: 'Mantimentos e validade', novo: 'Mantimento', vazio: 'Nenhum mantimento anotado.', detalhe: 'Quantidade', data: 'Vence em' },
  visita: { titulo: 'Agenda de visitas', novo: 'Quem visitar', vazio: 'Nenhuma visita marcada.', detalhe: 'Observação', data: 'Dia' },
  ocorrencia: { titulo: 'Ocorrências do culto', novo: 'O que aconteceu', vazio: 'Nenhuma ocorrência visível.' },
}
const br = (d: string) => d.split('-').reverse().join('/')

/** Listas do dia a dia do ministério. As seções dependem do ministério. */
export function Rotinas({ ctx, veCaixa }: { ctx: Contexto; veCaixa: boolean }) {
  const m = ctx.vinculo.ministerio
  const [registros, setRegistros] = useState<Registro[] | null>(null)
  const [dizimos, setDizimos] = useState<{ inicio: string; evento: string; nomes: string }[]>([])
  const [erro, setErro] = useState('')
  const hoje = new Date().toLocaleDateString('en-CA')
  const secoes = secoesDe(m.nome)

  const carregar = useCallback(async () => {
    const r = await cliente().from('registros').select('*').eq('ministerio_id', m.id).order('criado_em')
    if (r.error) return setErro('Não foi possível carregar. Se é a primeira vez, falta rodar no Supabase a atualização das rotinas.')
    setRegistros(Array.isArray(r.data) ? r.data as Registro[] : [])
  }, [m.id])
  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => {
    if (!secoesDe(m.nome).includes('dizimos')) return
    void cliente().rpc('recolhimentos').then(r => setDizimos(Array.isArray(r.data) ? r.data : []))
  }, [m.nome])

  async function gravar(pedido: PromiseLike<{ error: unknown }>, ok?: string) {
    setErro('')
    const { error } = await pedido
    if (error) { setErro('Não foi possível salvar. Confira a internet e tente de novo.'); return false }
    if (ok) avisar(ok)
    await carregar()
    return true
  }
  const inserir = (linhas: object[], ok: string) => gravar(cliente().from('registros').insert(linhas.map(l => ({ ministerio_id: m.id, ...l }))), ok)
  const marcar = (r: Registro, feito: boolean) => void gravar(cliente().rpc('marcar_registro', { p_id: r.id, p_dia: feito ? hoje : null }))
  async function apagar(r: Registro) {
    if (await confirmarExclusao(`Tirar "${r.texto}"?`, 'Tirar')) await gravar(cliente().from('registros').delete().eq('id', r.id))
  }
  async function lancar(r: Registro) {
    const dito = window.prompt(`Quanto custou "${r.texto}"? (R$)`)
    if (dito === null) return
    const centavos = Math.round(Number(dito.replace(/\./g, '').replace(',', '.')) * 100)
    if (!(centavos > 0)) return setErro('Valor inválido.')
    if (await gravar(cliente().from('caixa_lancamentos').insert({ ministerio_id: m.id, tipo: 'gasto', valor_centavos: centavos, descricao: `Compra: ${r.texto}`, data: hoje }), 'Lançado no caixa'))
      await gravar(cliente().from('registros').delete().eq('id', r.id))
  }

  if (!registros) return <><h1>Rotinas</h1>{erro ? <p className="erro" role="alert">{erro}</p> : <p className="muted" role="status">Carregando…</p>}</>

  return (
    <>
      <h1>Rotinas</h1>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {secoes.map(tipo => {
        if (tipo === 'dizimos') return (
          <section key={tipo} className="card rotina" aria-label="Recolhimento de dízimo">
            <h2>Recolhimento de dízimo</h2>
            {dizimos.length === 0 && <p className="muted">Ninguém escalado nos últimos 45 dias.</p>}
            <ul>{dizimos.map(d => <li key={d.inicio + d.evento}><span className="quem">{d.evento}<small>{diaHora(d.inicio)} · {d.nomes}</small></span></li>)}</ul>
            <p className="muted">Registre o valor no Caixa, em “Entrada”.</p>
          </section>
        )
        const s = SECOES[tipo]
        const lista = registros.filter(r => r.tipo === tipo)
        if (tipo === 'validade') lista.sort((a, b) => (a.data ?? '9').localeCompare(b.data ?? '9'))
        if (tipo === 'visita') lista.sort((a, b) => (a.data ?? '9').localeCompare(b.data ?? '9'))
        if (tipo === 'ocorrencia') lista.reverse()
        const marca = tipo === 'conferencia' || tipo === 'compra'
        const feito = (r: Registro) => tipo === 'conferencia' ? r.feito_em === hoje : !!r.feito_em
        const prontas = tipo === 'conferencia' && lista.length === 0 && ctx.podeEditar ? sugestoes(m.nome) : []
        return (
          <section key={tipo} className="card rotina" aria-label={s.titulo}>
            <h2>{s.titulo}{tipo === 'conferencia' && lista.length > 0 && <small> {lista.filter(feito).length}/{lista.length} hoje</small>}</h2>
            {lista.length === 0 && <p className="muted">{s.vazio}</p>}
            <ul>{lista.map(r => {
              const situ = tipo === 'validade' && r.data ? validade(r.data, hoje) : 'ok'
              const info = [r.detalhe, r.data && `${tipo === 'validade' ? 'vence ' : ''}${br(r.data)}`, tipo === 'ocorrencia' && `${diaHora(r.criado_em)}${r.autor ? ` · ${r.autor}` : ''}`].filter(Boolean).join(' · ')
              return <li key={r.id} className={marca && feito(r) ? 'feito' : undefined}>
                {marca && <input type="checkbox" aria-label={r.texto} checked={feito(r)} onChange={e => marcar(r, e.target.checked)} />}
                <span className="quem">{r.texto}{info && <small>{info}</small>}</span>
                {situ !== 'ok' && <em className={situ === 'vencido' ? 'selo-vencido' : 'selo-rep'}>{situ === 'vencido' ? 'Vencido' : 'Vencendo'}</em>}
                {tipo === 'compra' && veCaixa && <button type="button" className="btn btn-sec" onClick={() => void lancar(r)}>Lançar no caixa</button>}
                {ctx.podeEditar && <button type="button" className="tirar-nome" aria-label={`Tirar ${r.texto}`} onClick={() => void apagar(r)}>✕</button>}
              </li>
            })}</ul>
            {prontas.length > 0 && <button type="button" className="btn btn-sec" onClick={() => void inserir(prontas.map(texto => ({ tipo, texto })), 'Lista criada')}>Usar lista sugerida</button>}
            {tipo === 'compra' && lista.some(r => !r.feito_em) && <a className="btn btn-sec" href={linkWhatsApp([`*Lista de compras · ${m.nome}*`, '', ...lista.filter(r => !r.feito_em).map(r => `• ${r.texto}${r.detalhe ? ` (${r.detalhe})` : ''}`)].join('\n'))} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>}
            {(ctx.podeEditar || tipo === 'compra' || tipo === 'ocorrencia') && <Novo secao={s} salvar={campos => inserir([{ tipo, ...campos }], tipo === 'ocorrencia' ? 'Ocorrência enviada à liderança' : 'Adicionado')} />}
          </section>
        )
      })}
    </>
  )
}

function Novo({ secao, salvar }: { secao: { novo: string; detalhe?: string; data?: string }; salvar: (campos: object) => Promise<boolean> }) {
  const [c, setC] = useState({ texto: '', detalhe: '', data: '' })
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (c.texto.trim() && await salvar({ texto: c.texto.trim(), detalhe: c.detalhe.trim() || null, data: c.data || null })) setC({ texto: '', detalhe: '', data: '' })
  }
  return (
    <form className="rotina-novo" onSubmit={enviar}>
      <label>{secao.novo}<input required maxLength={500} value={c.texto} onChange={e => setC({ ...c, texto: e.target.value })} /></label>
      {secao.detalhe && <label>{secao.detalhe}<input maxLength={200} value={c.detalhe} onChange={e => setC({ ...c, detalhe: e.target.value })} /></label>}
      {secao.data && <label>{secao.data}<input type="date" required value={c.data} onChange={e => setC({ ...c, data: e.target.value })} /></label>}
      <button className="btn">Adicionar</button>
    </form>
  )
}
