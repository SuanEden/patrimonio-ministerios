import { useMiniaturas } from '../lib/miniaturas'
import { Miniatura } from './Miniatura'
import { useMemo, useState, type ReactNode } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import type { Equipamento } from '../lib/tipos'
import { combinaBusca, estadoGarantia, estoqueBaixo, moeda, rotuloSituacao, SITUACAO } from '../lib/formato'
import { Icone } from '../lib/icones'
import { useComputador } from '../lib/movimento'
import { agrupar, iconeDe } from '../lib/aparencia'
import { valorDe, valorEmEstoque } from '../lib/totais'
import { recentes } from '../lib/efeitos'
import { Marca } from './Marca'
import { Deslizar } from './Deslizar'
import { Tabela } from './Tabela'
import { Detalhe } from './Detalhe'
import { Cartoes, PainelItem } from './PatrimonioPainel'
import { emArvore, onde } from '../lib/ligados'
import { alternarUso, motivoSemTroca, podeAlternar } from '../lib/uso'
import { avisar } from '../lib/interacao'
import { Formulario } from './Formulario'
import { SeloGarantia, SeloSituacao } from './Selos'
import { Seletor } from './Seletor'

export function Estoque({ ctx, vista, setVista, ferramentas }: { ctx: Contexto; vista: Vista; setVista: (v: Vista) => void; ferramentas?: ReactNode }) {
  if (vista.t === 'detalhe') {
    const e = ctx.equipamentos.find(x => x.id === vista.id)
    if (e) return <Detalhe key={e.id} ctx={ctx} e={e} setVista={setVista} lido={vista.lido} />
    return <div className="card"><p>Equipamento não encontrado.</p><button className="btn btn-sec" onClick={() => setVista({ t: 'lista' })}>Voltar</button></div>
  }
  if (vista.t === 'form') return <Formulario ctx={ctx} vista={vista} setVista={setVista} />
  return <Lista ctx={ctx} setVista={setVista} inicial={vista} ferramentas={ferramentas} />
}

type Filtro = 'todos' | 'garantia' | 'baixo'

function Lista({ ctx, setVista, inicial, ferramentas }: { ctx: Contexto; setVista: (v: Vista) => void; inicial: Extract<Vista, { t: 'lista' }>; ferramentas?: ReactNode }) {
  const computador = useComputador()
  // Em tela larga: cartões (padrão) ou lista, com o item escolhido ao lado.
  const largo = computador && (window.matchMedia?.('(min-width: 900px)').matches ?? false)
  const [visao, setVisao] = useState(() => localStorage.getItem('patrimonio-visao') === 'lista' ? 'lista' : 'cartoes')
  const [escolha, setEscolha] = useState('')
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [situacao, setSituacao] = useState(inicial.situacao ?? '')
  const [categoria, setCategoria] = useState(inicial.categoria ?? '')
  const [local, setLocal] = useState(inicial.local ?? '')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const ativos = [tipo, situacao, categoria, local].filter(Boolean).length
  const [aberto, setAberto] = useState(false)

  const todos = ctx.equipamentos
  const categorias = useMemo(() => [...new Set(todos.map(e => e.categoria).filter(Boolean) as string[])].sort(), [todos])
  const locais = useMemo(() => [...new Set(todos.map(e => e.local).filter(Boolean) as string[])].sort(), [todos])
  const nomes = useMemo(() => new Map(todos.map(e => [e.id, e])), [todos])

  const lista = todos.filter(e =>
    combinaBusca(e, q) &&
    (!tipo || e.tipo === tipo) && (!situacao || e.situacao === situacao) &&
    (!categoria || (categoria === '-' ? !e.categoria : e.categoria === categoria)) && (!local || (local === '-' ? !e.local : e.local === local)) &&
    (filtro === 'todos' || (filtro === 'baixo' ? estoqueBaixo(e) : ['vencendo', 'vencida'].includes(estadoGarantia(e.garantia_ate).tipo))))

  const total = valorEmEstoque(lista)
  const { raizes, dentro } = emArvore(lista, todos)
  const naLista = new Set(lista.map(e => e.id))
  // Valor de cada local conta também o que está dentro dos itens principais.
  const grupos = agrupar(raizes, 'local').map(g => ({ ...g, valor: valorEmEstoque(g.itens.flatMap(e => [e, ...dentro(e.id).filter(x => naLista.has(x.id))])) }))
  const [abertos, setAbertos] = useState<Set<string>>(new Set())
  const [fechados, setFechados] = useState<Set<string>>(new Set())
  // Na busca, abre sozinho o principal que tem dentro algo que combinou.
  const fotos = useMiniaturas(computador && !largo ? [] : todos.map(e => e.foto_path))
  const trocarUso = (e: Equipamento) => !ctx.offline && ctx.podeItem(e) && podeAlternar(e) ? () => void alternarUso(e, ctx.recarregar) : undefined
  const estaAberto = (id: string) => abertos.has(id) || (!!q && !fechados.has(id) && dentro(id).some(x => naLista.has(x.id)))
  const alternar = (id: string) => {
    const abrir = !estaAberto(id)
    const troca = (s: Set<string>, por: boolean) => { const n = new Set(s); if (por) n.add(id); else n.delete(id); return n }
    setAbertos(s => troca(s, abrir)); setFechados(s => troca(s, !abrir))
  }
  const porCategoria = agrupar(todos, 'categoria').filter(g => g.nome)
  const marcado = lista.find(e => e.id === escolha) ?? lista[0]
  const movimentar = (id: string) => { setVista({ t: 'detalhe', id }); setTimeout(() => { const aba = document.getElementById('aba-mov'); aba?.click(); aba?.scrollIntoView({ behavior: 'smooth' }) }, 400) }
  const filtrando = !!(q || tipo || situacao || categoria || local || filtro !== 'todos')

  return (
    <>
      <div className="titulo-linha titulo-estoque">
        <h1>{largo ? 'Patrimônio' : 'Estoque'}</h1>
        {largo && <div className="segmentos" role="group" aria-label="Visão">{([['cartoes', 'Cartões'], ['lista', 'Lista']] as const).map(([k, r]) => <button key={k} type="button" aria-pressed={visao === k} onClick={() => { setVisao(k); localStorage.setItem('patrimonio-visao', k) }}>{r}</button>)}</div>}
        {ferramentas}
        {ctx.podeEditar && <button className="btn so-celular" onClick={() => setVista({ t: 'form' })}>+ Novo<span className="so-computador"> equipamento</span></button>}
      </div>
      <div className="filtros card">
        <div className="filtros-linha">
          <input type="search" aria-label="Buscar no estoque" placeholder="Buscar nome ou etiqueta" value={q} onChange={e => setQ(e.target.value)} />
          {!computador && <button className="btn btn-sec" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>Filtros{ativos > 0 ? ` (${ativos})` : ''}</button>}
        </div>
        {(computador || aberto) && <div className="grade-filtros">
          <Seletor aria-label="Tipo" value={tipo} onChange={e => setTipo(e.target.value)}>
            <option value="">Tipo</option><option value="patrimonio">Patrimônio</option><option value="consumivel">Consumível</option>
          </Seletor>
          <Seletor aria-label="Situação" value={situacao} onChange={e => setSituacao(e.target.value)}>
            <option value="">Situação</option>
            {Object.entries(SITUACAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Seletor>
          <Seletor aria-label="Categoria" value={categoria} onChange={e => setCategoria(e.target.value)}>
            <option value="">Categoria</option><option value="-">Sem categoria</option>{categorias.map(c => <option key={c}>{c}</option>)}
          </Seletor>
          <Seletor aria-label="Local" value={local} onChange={e => setLocal(e.target.value)}>
            <option value="">Local</option><option value="-">Sem local</option>{locais.map(c => <option key={c}>{c}</option>)}
          </Seletor>
        </div>}
        <div className="chips atalhos" role="group" aria-label="Atalhos">
          <Marca />
          <button className="chip" aria-pressed={filtro === 'todos' && !categoria} onClick={() => { setFiltro('todos'); setCategoria('') }}>Todos {todos.length}</button>
          {porCategoria.map(g => <button key={g.nome} className="chip" aria-pressed={categoria === g.nome} onClick={() => setCategoria(c => (c === g.nome ? '' : g.nome))}>{g.nome} {g.itens.length}</button>)}
          {([['garantia', 'Garantia vencendo'], ['baixo', 'Estoque baixo']] as const).map(([k, r]) => (
            <button key={k} className="chip" aria-pressed={filtro === k} onClick={() => setFiltro(f => (f === k ? 'todos' : k))}>{r}</button>
          ))}
          {filtrando && <button className="chip" onClick={() => { setQ(''); setTipo(''); setSituacao(''); setCategoria(''); setLocal(''); setFiltro('todos') }}>Limpar filtros</button>}
        </div>
      </div>
      <p className="muted" role="status">{lista.length} {lista.length === 1 ? 'item' : 'itens'}{lista.length > 0 && <span> · valor <span className="valor">{moeda(total)}</span></span>}</p>
      {todos.length === 0 && <div className="card"><p>Nenhum equipamento cadastrado no ministério <strong>{ctx.vinculo.ministerio.nome}</strong>.{ctx.vinculo.pastor && ' Se esperava ver itens, troque o ministério no alto do menu.'}</p>{ctx.podeEditar && <button className="btn" onClick={() => setVista({ t: 'form' })}>Cadastrar o primeiro</button>}</div>}
      {todos.length > 0 && lista.length === 0 && <div className="card"><p>Nada encontrado com esses filtros.</p></div>}
      {computador ? lista.length > 0 && <div className={largo && marcado ? 'pt-grade' : undefined}>
        <div>{largo && visao === 'cartoes' ? <Cartoes itens={lista} fotos={fotos} escolhido={marcado?.id} escolher={setEscolha} /> : <Tabela trocarUso={trocarUso} semTroca={e => avisar(motivoSemTroca(e, ctx.offline))} itens={raizes} dentro={dentro} aberto={estaAberto} alternar={alternar} aoAbrir={id => largo ? setEscolha(id) : setVista({ t: 'detalhe', id })} />}</div>
        {largo && marcado && <PainelItem e={marcado} foto={fotos.get(marcado.foto_path ?? '')} abrir={() => setVista({ t: 'detalhe', id: marcado.id })}
          movimentar={ctx.podeItem(marcado) && !ctx.offline ? () => movimentar(marcado.id) : undefined} trocarUso={trocarUso(marcado)} />}
      </div> : grupos.map(g => (
        <section key={g.nome} className="grupo-local" aria-label={g.nome || 'Sem local'}>
          {(grupos.length > 1 || g.nome) && <h2><span>{g.nome || 'Sem local'}</span>{g.valor > 0 && <span className="valor">{moeda(g.valor)}</span>}</h2>}
          <ul className="lista">{g.itens.map(e => { const filhos = dentro(e.id), ver = estaAberto(e.id); return (
            <li key={e.id} className={trocarUso(e) ? 'com-troca' : undefined}>
              <div className="cartao-item">
              <Deslizar
                direita={ctx.podeEditar ? { rotulo: 'Editar', fazer: () => setVista({ t: 'detalhe', id: e.id }) } : undefined}
                esquerda={ctx.podeEditar ? { rotulo: 'Movimentar', fazer: () => { setVista({ t: 'detalhe', id: e.id }); setTimeout(() => { const aba = document.getElementById('aba-mov'); aba?.click(); aba?.scrollIntoView({ behavior: 'smooth' }) }, 400) } } : undefined}>
                <button className={recentes.has(e.id) ? 'linha item novo' : 'linha item'} onClick={() => setVista({ t: 'detalhe', id: e.id })}>
                  <Miniatura e={e} url={fotos.get(e.foto_path ?? '')} />
                  <span className="linha-corpo">
                    <strong>{e.nome}</strong>
                    {grupos.length < 2 && (e.local || e.ponto) && <span className="muted">{onde(e)}</span>}
                    <span className="muted">{e.codigo ?? (e.tipo === 'consumivel' ? 'Consumível' : 'Sem etiqueta')}{e.marca ? ` · ${e.marca}` : ''}{e.anexado_a && nomes.get(e.anexado_a) ? ` · vinculado a ${nomes.get(e.anexado_a)!.nome}` : ''}</span>
                    <SeloGarantiaPerto e={e} />
                  </span>
                  <span className="linha-fim">
                    {e.valor_centavos != null && <strong className="valor">{moeda(valorDe(e))}</strong>}
                    <Estado e={e} />
                  </span>
                </button>
              </Deslizar>
              {trocarUso(e) && <button className="troca-uso troca-celular" aria-label={`${e.nome}: ${e.no_uso ? 'em uso, marcar como guardado' : 'guardado, marcar como em uso'}`} onClick={trocarUso(e)}><SeloSituacao e={e} /></button>}
              </div>
              {filhos.length > 0 && <button className="abre-dentro" aria-expanded={ver} onClick={() => alternar(e.id)}>
                <Icone nome="abrir" tamanho={18} />{filhos.length === 1 ? '1 vinculado' : `${filhos.length} vinculados`}</button>}
              {ver && filhos.length > 0 && <ul className="dentro" aria-label={`Vinculados a ${e.nome}`}>{filhos.map(f => (
                <li key={f.id}><button onClick={() => setVista({ t: 'detalhe', id: f.id })}>
                  <Icone nome={iconeDe(f.categoria, f.tipo)} tamanho={18} />
                  <span className="linha-corpo"><strong>{f.nome}</strong><span className="muted">{f.codigo ?? (f.tipo === 'consumivel' ? 'Consumível' : 'Sem etiqueta')} · {onde(f)}</span></span>
                  <span className="linha-fim"><Estado e={f} /></span>
                </button></li>
              ))}</ul>}
            </li>
          ) })}</ul>
        </section>
      ))}
    </>
  )
}

/** Na lista só aparece a garantia que pede atenção. */
function SeloGarantiaPerto({ e }: { e: Equipamento }) {
  return ['vencendo', 'vencida'].includes(estadoGarantia(e.garantia_ate).tipo) ? <span className="selos"><SeloGarantia e={e} /></span> : null
}

function Estado({ e }: { e: Equipamento }) {
  if (e.tipo === 'consumivel') return <small className={estoqueBaixo(e) ? 'qtd tom-aviso' : 'qtd'}>{e.quantidade} un.{estoqueBaixo(e) ? ' · repor' : ''}</small>
  if (e.situacao === 'disponivel') return <small>pronto</small>
  return <small className={e.situacao === 'manutencao' ? 'tom-aviso' : e.situacao === 'em_uso' ? 'tom-info' : undefined}>{rotuloSituacao(e).toLowerCase()}</small>
}
