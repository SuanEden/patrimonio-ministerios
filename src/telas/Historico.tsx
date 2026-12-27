import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Contexto } from '../lib/contexto'
import { carregarAlteracoes, carregarMovimentacoes, urlAssinada } from '../lib/dados'
import { CONSERVACAO, dataBR, ROTULO_CAMPO, TIPO_MOVIMENTACAO, valorLegivel } from '../lib/formato'
import type { Alteracao, Equipamento, Movimentacao } from '../lib/tipos'

const IGNORAR = new Set(['id', 'ministerio_id', 'criado_em', 'legado_id', 'responsavel_id', 'criado_por', 'user_id', 'equipamento_id', 'path', 'mime', 'tamanho', 'categoria_doc'])

export function Historico({ ctx, e, versao }: { ctx: Contexto; e: Equipamento; versao: number }) {
  const [movs, setMovs] = useState<Movimentacao[] | null>(null)
  const [alts, setAlts] = useState<Alteracao[] | null>(null)
  const [erro, setErro] = useState('')
  const quem = useCallback((userId: string | null) => ctx.membros.find(m => m.user_id === userId)?.nome ?? 'Alguém', [ctx.membros])
  const membro = (id: string | null) => ctx.membros.find(m => m.id === id)?.nome

  useEffect(() => {
    let vivo = true
    Promise.all([carregarMovimentacoes(e.id), carregarAlteracoes(e.id)])
      .then(([m, a]) => { if (vivo) { setMovs(m); setAlts(a); setErro('') } })
      .catch(() => { if (vivo) setErro('Não foi possível carregar o histórico.') })
    return () => { vivo = false }
  }, [e.id, versao, ctx.equipamentos])

  async function abrirFoto(path: string) {
    const u = await urlAssinada('fotos', path, 300)
    if (u) window.open(u, '_blank', 'noopener')
  }

  type Evento = { quando: string; chave: string; corpo: ReactNode }
  const eventos: Evento[] = []
  for (const m of movs ?? []) {
    eventos.push({
      quando: m.criado_em, chave: `m${m.id}`, corpo: (
        <>
          <strong>{TIPO_MOVIMENTACAO[m.tipo]}{e.tipo === 'consumivel' ? ` · ${m.quantidade} un.` : ''}</strong>
          <span className="muted">
            {membro(m.membro_id) && `Com ${membro(m.membro_id)}. `}registrado por {quem(m.criado_por)}{m.local_destino && ` · em ${m.local_destino}`}
            {m.devolucao_prevista && ` · devolução prevista ${dataBR(m.devolucao_prevista.slice(0, 10))}`}
            {m.termo_aceito && ' · termo aceito'}
            {m.conservacao_apos && ` · estado: ${CONSERVACAO[m.conservacao_apos]}`}
            {m.motivo && ` · “${m.motivo}”`}
          </span>
          {m.foto_path && <button className="link" onClick={() => void abrirFoto(m.foto_path!)}>Ver foto</button>}
        </>
      ),
    })
  }
  for (const a of alts ?? []) {
    if (a.tabela === 'equipamentos' && a.acao === 'update' && a.depois && Object.keys(a.depois).every(k => k === 'situacao' || k === 'quantidade' || k === 'responsavel_id' || k === 'ultima_manutencao' || k === 'conservacao') && movs?.some(m => Math.abs(new Date(m.criado_em).getTime() - new Date(a.criado_em).getTime()) < 2000)) continue
    const campos = Object.keys(a.depois ?? a.antes ?? {}).filter(k => !IGNORAR.has(k) && !k.endsWith('_id'))
    let corpo: ReactNode
    if (a.tabela === 'documentos') {
      const nome = String((a.depois ?? a.antes)?.nome ?? '')
      corpo = <strong>{a.acao === 'insert' ? 'Documento anexado' : a.acao === 'delete' ? 'Documento excluído' : 'Documento alterado'}: {nome}</strong>
    } else if (a.acao === 'insert') corpo = <strong>Equipamento cadastrado</strong>
    else if (a.acao === 'delete') corpo = <strong>Equipamento excluído</strong>
    else {
      if (!campos.length) continue
      corpo = <>{campos.map(k => (
        <span key={k}><strong>{ROTULO_CAMPO[k] ?? k}</strong>: {valorLegivel(k, a.antes?.[k])} → {valorLegivel(k, a.depois?.[k])}</span>
      ))}</>
    }
    eventos.push({ quando: a.criado_em, chave: `a${a.id}`, corpo: <>{corpo}<span className="muted">por {quem(a.usuario)}</span></> })
  }
  eventos.sort((x, y) => y.quando.localeCompare(x.quando))

  return (
    <section className="card" aria-labelledby="h-hist">
      <h2 id="h-hist">Histórico</h2>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {!erro && movs === null && <p className="muted" role="status">Carregando…</p>}
      {movs && eventos.length === 0 && <p className="muted">Nada registrado ainda.</p>}
      <ul className="linha-tempo">
        {eventos.map(ev => (
          <li key={ev.chave}>
            <time className="muted" dateTime={ev.quando}>{new Date(ev.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time>
            <div className="linha-corpo">{ev.corpo}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}
