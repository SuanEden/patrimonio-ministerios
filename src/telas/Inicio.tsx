import { useEffect, useState } from 'react'
import { Grupos } from './Grupos'
import { Mural } from './Mural'
import { Painel } from './Painel'
import { OutrosMinisterios, Pedidos } from './Acessos'
import type { Contexto, Vista } from '../lib/contexto'
import { carregarEventos, cliente } from '../lib/dados'
import { diaHora, meus, proximos, type Evento } from '../lib/escalas'
import { agendaProxima } from '../lib/inicio'
import { avisar } from '../lib/interacao'
import { dataBR, emAtraso, estadoGarantia, estadoLimpeza, estadoManutencao, estoqueBaixo, moeda } from '../lib/formato'
import { incompletos } from '../lib/completar'
import { faltaPatrimoniar } from '../lib/equipamentos'
import { Icone, type NomeIcone } from '../lib/icones'

interface Alerta { chave: string; id: string; icone: NomeIcone; nome: string; texto: string; selo: string; tom: 'perigo' | 'aviso' }
interface Convite { id: string; nome: string; instrumento: string | null }
interface Pendencia { chave: string; topo: string; dia: string; nome: string; texto: string; quando: string; area: string; acao: string; forte?: boolean; tocar: () => void }

const semana = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
const doisDigitos = (d: Date) => String(d.getDate()).padStart(2, '0')
const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

export function Inicio({ ctx, abrir, ir, ajustes, veCaixa }: { ctx: Contexto; abrir: (v: Vista) => void; ir: (r: 'estoque' | 'completar' | 'escalas' | 'membros' | 'caixa' | 'orcamentos') => void; ajustes: () => void; veCaixa: boolean }) {
  const todos = ctx.equipamentos
  const faltando = incompletos(todos).length
  const pendentes = ctx.podeEditar ? faltaPatrimoniar(todos, ctx.limite) : []
  const pat = todos.filter(e => e.tipo === 'patrimonio')
  const m = ctx.vinculo.ministerio, eu = ctx.vinculo.membroId
  const [todasPendencias, setTodasPendencias] = useState(false)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [convites, setConvites] = useState<Convite[]>([])
  const [saldo, setSaldo] = useState<number | null>(null)
  const [orcamentos, setOrcamentos] = useState(0)
  const [erro, setErro] = useState('')
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    if (ctx.offline) return
    let vivo = true
    carregarEventos(m.id).then(l => { if (vivo && Array.isArray(l)) setEventos(l) }).catch(() => undefined)
    void (async () => {
      if (ctx.ehLider) {
        const c = await cliente().from('evento_nomes').select('id, nome, instrumento, evento_id').eq('ministerio_id', m.id).eq('estado', 'aguardando').is('saiu_em', null)
        if (vivo && Array.isArray(c.data)) setConvites(c.data as Convite[])
      }
      if (veCaixa) {
        const [s, o] = await Promise.all([cliente().rpc('caixa_saldos'), cliente().from('orcamentos').select('id, status').eq('ministerio_id', m.id)])
        if (!vivo) return
        const meu = Array.isArray(s.data) ? (s.data as { ministerio_id: string; saldo: number }[]).find(x => x.ministerio_id === m.id) : undefined
        if (Array.isArray(s.data)) setSaldo(Number(meu?.saldo ?? 0))
        if (Array.isArray(o.data)) setOrcamentos((o.data as { status: string }[]).filter(x => x.status === 'rascunho').length)
      }
    })().catch(() => undefined)
    return () => { vivo = false }
  }, [m.id, ctx.offline, ctx.ehLider, veCaixa, versao])

  // Ordem de urgência: atrasos, garantias, revisões, estoque.
  const nomeDe = (id: string) => todos.find(e => e.id === id)?.nome ?? 'Equipamento'
  const alertas: Alerta[] = [
    ...ctx.emprestimos.filter(x => emAtraso(x.devolucao_prevista)).map((x): Alerta => ({
      chave: `atr-${x.equipamento_id}`, id: x.equipamento_id, icone: 'emprestimos', nome: nomeDe(x.equipamento_id), tom: 'perigo', selo: 'Atrasado',
      texto: `Com ${ctx.membros.find(m => m.id === x.membro_id)?.nome ?? 'alguém'} · era para ${dataBR(x.devolucao_prevista!.slice(0, 10))}`,
    })),
    ...todos.filter(e => ['vencendo', 'vencida'].includes(estadoGarantia(e.garantia_ate).tipo))
      .sort((a, b) => a.garantia_ate!.localeCompare(b.garantia_ate!))
      .map((e): Alerta => {
        const g = estadoGarantia(e.garantia_ate)
        const vencida = g.tipo === 'vencida'
        return { chave: `gar-${e.id}`, id: e.id, icone: 'documento', nome: e.nome, tom: vencida ? 'perigo' : 'aviso',
          selo: vencida ? 'Vencida' : g.dias === 0 ? 'Hoje' : `${g.dias} dias`, texto: `Garantia até ${dataBR(e.garantia_ate)}` }
      }),
    ...todos.filter(e => ['vencendo', 'vencida'].includes(estadoManutencao(e).tipo) && e.situacao !== 'baixado')
      .sort((a, b) => estadoManutencao(a).proxima!.localeCompare(estadoManutencao(b).proxima!))
      .map((e): Alerta => {
        const m = estadoManutencao(e)
        const atrasada = m.tipo === 'vencida'
        return { chave: `rev-${e.id}`, id: e.id, icone: 'inventario', nome: e.nome, tom: atrasada ? 'perigo' : 'aviso',
          selo: atrasada ? 'Atrasada' : m.dias === 0 ? 'Hoje' : `${m.dias} dias`, texto: `Revisão em ${dataBR(m.proxima)}` }
      }),
    ...todos.filter(e => ['vencendo', 'vencida'].includes(estadoLimpeza(e).tipo) && e.situacao !== 'baixado')
      .sort((a, b) => estadoLimpeza(a).dias! - estadoLimpeza(b).dias!)
      .map((e): Alerta => {
        const l = estadoLimpeza(e), atrasada = l.tipo === 'vencida'
        return { chave: `lim-${e.id}`, id: e.id, icone: 'inventario', nome: e.nome, tom: atrasada ? 'perigo' : 'aviso',
          selo: atrasada ? 'Atrasada' : l.dias === 0 ? 'Hoje' : `${l.dias} dias`, texto: `Limpeza em ${dataBR(l.proxima)}` }
      }),
    ...todos.filter(estoqueBaixo).map((e): Alerta => ({
      chave: `bx-${e.id}`, id: e.id, icone: 'consumivel', nome: e.nome, tom: 'aviso', selo: `${e.quantidade} un.`, texto: `Estoque baixo (mínimo ${e.quantidade_minima})`,
    })),
  ]

  const futuros = proximos(eventos)
  const proximo = meus(futuros, eu)[0] ?? futuros[0]
  const minha = proximo?.escalas.filter(s => s.membro_id === eu) ?? []
  const confirmados = proximo?.escalas.filter(s => s.resposta === 'vai').length ?? 0
  const funcoes = [...new Set(proximo?.escalas.map(s => s.funcao))].map(f => ({
    funcao: f,
    nomes: proximo!.escalas.filter(s => s.funcao === f && s.resposta !== 'nao').map(s => ctx.membros.find(x => x.id === s.membro_id)?.nome.split(' ')[0] ?? 'Alguém').join(', '),
  }))
  const semResposta = proximo?.escalas.filter(s => !s.resposta).length ?? 0
  const ativos = ctx.membros.filter(x => x.ativo)
  const semAcesso = ativos.filter(x => !x.user_id).length
  const prontos = pat.filter(e => e.situacao === 'disponivel').length
  const urgentes = alertas.filter(a => a.tom === 'perigo').length

  async function responder(vai: boolean) {
    setErro('')
    const { error } = await cliente().rpc('responder_escala', { p_evento: proximo!.id, p_vai: vai })
    if (error) return setErro('Não foi possível responder. Tente de novo.')
    avisar(vai ? 'Presença confirmada' : 'Aviso enviado ao líder'); setVersao(v => v + 1)
  }

  const deEvento = (e: Evento, extra: Pick<Pendencia, 'nome' | 'texto' | 'acao' | 'forte'>, chave: string): Pendencia => {
    const d = new Date(e.inicio)
    return { chave, topo: semana(d), dia: doisDigitos(d), quando: hora(d), area: 'Agenda', tocar: () => ir('escalas'), ...extra }
  }
  const limite = Date.now() + 14 * 864e5
  const pendencias: Pendencia[] = [
    ...meus(futuros, eu).filter(e => e.escalas.some(s => s.membro_id === eu && !s.resposta)).map(e => deEvento(e, { nome: e.nome, texto: 'Confirme sua presença', acao: 'Responder', forte: true }, `r-${e.id}`)),
    ...convites.map((c): Pendencia => ({ chave: `c-${c.id}`, topo: 'novo', dia: '+1', nome: `Convidado: ${c.nome}`, texto: c.instrumento || 'na escala', quando: '', area: 'Agenda', acao: 'Aprovar', forte: true, tocar: () => ir('escalas') })),
    ...(ctx.podeEscalar ? futuros.filter(e => !e.escalas.length && new Date(e.inicio).getTime() < limite).map(e => deEvento(e, { nome: e.nome, texto: 'Ainda sem escala', acao: 'Montar', forte: true }, `m-${e.id}`)) : []),
    ...(ctx.algumEquip ? alertas.map((a): Pendencia => ({ chave: a.chave, topo: '', dia: '!', nome: a.nome, texto: a.texto, quando: a.selo, area: 'Patrimônio', acao: 'Ver', tocar: () => abrir({ t: 'detalhe', id: a.id }) })) : []),
    ...pendentes.map((e): Pendencia => ({ chave: `p-${e.id}`, topo: '', dia: '!', nome: e.nome, texto: 'Falta patrimoniar (etiqueta e foto)', quando: moeda(e.valor_centavos), area: 'Patrimônio', acao: 'Ver', tocar: () => abrir({ t: 'detalhe', id: e.id }) })),
    ...(ctx.podeEditar && faltando > 0 ? [{ chave: 'completar', topo: '', dia: String(faltando), nome: 'Cadastro incompleto', texto: 'Falta valor, local, categoria ou foto', quando: '', area: 'Patrimônio', acao: 'Completar', tocar: () => ir('completar') }] : []),
  ]
  const semanaQueVem = agendaProxima(eventos)
  const primeiroNome = ctx.membros.find(x => x.id === eu)?.nome.split(' ')[0] ?? ''

  const cartoes = [
    { area: 'Agenda', icone: 'escalas' as const, valor: proximo ? `${semana(new Date(proximo.inicio))} ${hora(new Date(proximo.inicio))}` : 'Livre', texto: proximo?.nome ?? 'nenhum evento marcado', alerta: semResposta ? `${semResposta} sem resposta` : '', forte: true, tocar: () => ir('escalas') },
    { area: 'Membros', icone: 'membros' as const, valor: String(ativos.length), texto: 'na equipe', alerta: semAcesso ? `${semAcesso} sem 1º acesso` : '', forte: false, tocar: () => ir('membros') },
    ...(ctx.algumEquip ? [{ area: 'Patrimônio', icone: 'estoque' as const, valor: `${prontos} de ${pat.length}`, texto: 'itens prontos', alerta: urgentes ? `${urgentes} atrasado${urgentes > 1 ? 's' : ''}` : '', forte: true, tocar: () => ir('estoque') }] : []),
    ...(veCaixa ? [{ area: 'Caixa', icone: 'caixa' as const, valor: saldo === null ? '…' : moeda(saldo), texto: 'saldo do ministério', alerta: orcamentos ? `${orcamentos} orçamento${orcamentos > 1 ? 's' : ''} aguardando` : '', forte: false, tocar: () => ir(orcamentos ? 'orcamentos' : 'caixa') }] : []),
  ]

  const escalados = [...new Set(proximo?.escalas.filter(s => s.resposta !== 'nao').map(s => s.membro_id))].map(id => ctx.membros.find(x => x.id === id)?.nome ?? 'Alguém')
  const porConfirmar = [...new Set(proximo?.escalas.filter(s => s.resposta !== 'vai').map(s => s.funcao))]

  return (
    <div className="inicio">
      <header className="saudacao">
        <div>
          <h1>Olá{primeiroNome && `, ${primeiroNome}`}</h1>
          <p><span className="so-cel">{m.nome} · </span>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <button type="button" className="avatar so-cel" aria-label="Ajustes e conta" onClick={ajustes}>{primeiroNome[0] ?? '?'}</button>
      </header>
      <div className="resumo-areas">
        {cartoes.map(c => <button key={c.area} type="button" className="card" onClick={c.tocar}>
          <span className="area"><i><Icone nome={c.icone} tamanho={17} /></i>{c.area}</span>
          <strong className={c.area === 'Caixa' ? 'valor' : undefined}>{c.valor}</strong>
          <span className="muted">{c.texto}</span>
          {c.alerta && <em className={c.forte ? 'forte' : undefined}>{c.alerta}</em>}
        </button>)}
      </div>
      <div className={proximo ? 'hoje-grade com-painel' : 'hoje-grade'}>
        <div className="hoje-principal">
          <h2>Precisa de você{pendencias.length > 0 && ` (${pendencias.length})`}</h2>
          {pendencias.length === 0 ? <p className="card muted">Tudo em dia por aqui.</p> : <ul className="card bilhetes">
            {pendencias.slice(0, todasPendencias ? pendencias.length : 4).map(p => <li key={p.chave}>
              <button type="button" onClick={p.tocar}>
                <span className="bilhete-dia"><small>{p.topo}</small><b>{p.dia}</b></span>
                <span className="bilhete-nome"><b>{p.nome}</b><small>{p.texto}{p.topo && p.topo !== 'novo' && <span className="so-cel"> · {p.topo} {p.dia}</span>}</small></span>
                <span className="bilhete-meio"><b>{p.quando}</b><small>{p.area}</small></span>
                <span className={p.forte ? 'bilhete-acao forte' : 'bilhete-acao'}>{p.acao}</span>
              </button>
            </li>)}
          </ul>}
          {pendencias.length > 4 && <button type="button" className="link" aria-expanded={todasPendencias} onClick={() => setTodasPendencias(x => !x)}>{todasPendencias ? 'Mostrar menos' : `Ver todas (${pendencias.length})`}</button>}
          {!ctx.offline && <>
            <h2>Esta semana e avisos</h2>
            <div className="semana">{semanaQueVem.map(x => <button key={x.quando.toISOString() + x.nome} type="button" className="card" onClick={() => ir('escalas')}><b>{x.nome}</b><small>{diaHora(x.quando.toISOString())}</small></button>)}</div>
            <Mural ctx={ctx} />
          </>}
        </div>
        {proximo && <aside className="painel-proximo" aria-label="Próximo evento">
          <div className="proximo-cel so-cel">
            <small>{minha.length ? 'Seu próximo' : 'Próximo'} · {semana(new Date(proximo.inicio))} {doisDigitos(new Date(proximo.inicio))}, {hora(new Date(proximo.inicio))}</small>
            <button type="button" className="nome-evento" onClick={() => ir('escalas')}>{proximo.nome}</button>
            <small>{minha.length > 0 && `Você é ${minha.map(s => s.funcao).join(' e ')} · `}{confirmados} de {proximo.escalas.length} confirmados</small>
            <progress max={proximo.escalas.length || 1} value={confirmados} aria-label="Confirmados" />
            <div className="caras">
              {escalados.slice(0, 5).map((n, i) => <i key={i} title={n}>{n[0]}</i>)}
              {porConfirmar.length > 0 && <small>falta confirmar: {porConfirmar.join(', ')}</small>}
            </div>
          </div>
          <div className="par"><div><small>Próximo</small><b>{semana(new Date(proximo.inicio))} {doisDigitos(new Date(proximo.inicio))}</b></div><div><small>Horário</small><b>{hora(new Date(proximo.inicio))}</b></div></div>
          <button type="button" className="nome-evento" onClick={() => ir('escalas')}>{proximo.nome}</button>
          <div className="anel-confirmados" style={{ ['--parte' as string]: `${proximo.escalas.length ? Math.round((confirmados / proximo.escalas.length) * 100) : 0}%` }}><span><b>{confirmados}/{proximo.escalas.length}</b>confirmados</span></div>
          {funcoes.length > 0 && <dl>{funcoes.map(f => <div key={f.funcao}><dt>{f.funcao}</dt><dd>{f.nomes || 'falta alguém'}</dd></div>)}</dl>}
          {erro && <p className="erro" role="alert">{erro}</p>}
          {minha.length > 0 && <div className="resposta-painel">
            <button type="button" aria-pressed={minha.every(s => s.resposta === 'vai')} onClick={() => void responder(true)}>✓ Vou</button>
            <button type="button" aria-pressed={minha.every(s => s.resposta === 'nao')} onClick={() => void responder(false)}>Não posso</button>
          </div>}
        </aside>}
      </div>
      {ctx.ehAdmin && <Pedidos ministerioId={m.id} />}
      {ctx.algumEquip && todos.length > 0 && <details className="mais-patrimonio"><summary>Ver detalhes do patrimônio</summary><Grupos itens={todos} abrir={abrir} completar={ctx.podeEditar ? () => ir('completar') : undefined} /><Painel ctx={ctx} abrir={abrir} /></details>}
      {!ctx.vinculo.pastor && !ctx.offline && <OutrosMinisterios />}
      {todos.length === 0 && ctx.podeEditar && <div className="card"><p>Comece cadastrando seu primeiro equipamento.</p>
        <button className="btn" onClick={() => abrir({ t: 'form' })}>Cadastrar equipamento</button></div>}
    </div>
  )
}
