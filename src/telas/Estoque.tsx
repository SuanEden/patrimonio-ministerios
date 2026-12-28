import { useMemo, useState } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import type { Equipamento } from '../lib/tipos'
import { combinaBusca, estadoGarantia, estoqueBaixo, moeda, rotuloSituacao, SITUACAO } from '../lib/formato'
import { Icone } from '../lib/icones'
import { useComputador } from '../lib/movimento'
import { corDe } from '../lib/cores'
import { agrupar, iconeDe } from '../lib/aparencia'
import { valorDe, valorEmEstoque } from '../lib/totais'
import { recentes } from '../lib/efeitos'
import { Marca } from './Marca'
import { Deslizar } from './Deslizar'
import { Tabela } from './Tabela'
import { Detalhe } from './Detalhe'
import { Formulario } from './Formulario'
import { SeloGarantia } from './Selos'
import { Seletor } from './Seletor'

export function Estoque({ ctx, vista, setVista }: { ctx: Contexto; vista: Vista; setVista: (v: Vista) => void }) {
  if (vista.t === 'detalhe') {
    const e = ctx.equipamentos.find(x => x.id === vista.id)
    if (e) return <Detalhe ctx={ctx} e={e} setVista={setVista} />
    return <div className="card"><p>Equipamento não encontrado.</p><button className="btn btn-sec" onClick={() => setVista({ t: 'lista' })}>Voltar</button></div>
  }
  if (vista.t === 'form') return <Formulario ctx={ctx} vista={vista} setVista={setVista} />
  return <Lista ctx={ctx} setVista={setVista} inicial={vista} />
}

type Filtro = 'todos' | 'garantia' | 'baixo'

function Lista({ ctx, setVista, inicial }: { ctx: Contexto; setVista: (v: Vista) => void; inicial: Extract<Vista, { t: 'lista' }> }) {
  const computador = useComputador()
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
  const grupos = agrupar(lista, 'local')
  const porCategoria = agrupar(todos, 'categoria').filter(g => g.nome)
  const filtrando = !!(q || tipo || situacao || categoria || local || filtro !== 'todos')

  return (
    <>
      <div className="titulo-linha titulo-estoque">
        <h1>Estoque</h1>
        {ctx.podeEditar && <button className="btn" onClick={() => setVista({ t: 'form' })}>+ Novo<span className="so-computador"> equipamento</span></button>}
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
      {todos.length === 0 && <div className="card"><p>Nenhum equipamento cadastrado ainda.</p>{ctx.podeEditar && <button className="btn" onClick={() => setVista({ t: 'form' })}>Cadastrar o primeiro</button>}</div>}
      {todos.length > 0 && lista.length === 0 && <div className="card"><p>Nada encontrado com esses filtros.</p></div>}
      {computador ? lista.length > 0 && <Tabela itens={lista} aoAbrir={id => setVista({ t: 'detalhe', id })} /> : grupos.map(g => (
        <section key={g.nome} className="grupo-local" aria-label={g.nome || 'Sem local'}>
          {(grupos.length > 1 || g.nome) && <h2><span>{g.nome || 'Sem local'}</span>{g.valor > 0 && <span className="valor">{moeda(g.valor)}</span>}</h2>}
          <ul className="lista">{g.itens.map(e => (
            <li key={e.id}>
              <Deslizar
                direita={ctx.podeEditar ? { rotulo: 'Editar', fazer: () => setVista({ t: 'form', id: e.id }) } : undefined}
                esquerda={ctx.podeEditar ? { rotulo: 'Movimentar', fazer: () => { setVista({ t: 'detalhe', id: e.id }); setTimeout(() => document.getElementById('h-mov')?.scrollIntoView({ behavior: 'smooth' }), 400) } } : undefined}>
                <button className={recentes.has(e.id) ? 'linha item novo' : 'linha item'} onClick={() => setVista({ t: 'detalhe', id: e.id })}>
                  <span className="bolinha" style={{ ['--cat' as string]: corDe(e.categoria) }}><Icone nome={iconeDe(e.categoria, e.tipo)} tamanho={20} /></span>
                  <span className="linha-corpo">
                    <strong>{e.nome}</strong>
                    <span className="muted">{e.codigo ?? (e.tipo === 'consumivel' ? 'Consumível' : 'Sem etiqueta')}{e.marca ? ` · ${e.marca}` : ''}{e.anexado_a && nomes.get(e.anexado_a) ? ` · no kit ${nomes.get(e.anexado_a)!.nome}` : ''}</span>
                    <SeloGarantiaPerto e={e} />
                  </span>
                  <span className="linha-fim">
                    {e.valor_centavos != null && <strong className="valor">{moeda(valorDe(e))}</strong>}
                    <Estado e={e} />
                  </span>
                </button>
              </Deslizar>
            </li>
          ))}</ul>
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
  if (e.tipo === 'consumivel') return <small className={estoqueBaixo(e) ? 'tom-aviso' : undefined}>{e.quantidade} un.{estoqueBaixo(e) ? ' · repor' : ''}</small>
  if (e.situacao === 'disponivel') return <small>pronto</small>
  return <small className={e.situacao === 'manutencao' ? 'tom-aviso' : e.situacao === 'em_uso' ? 'tom-info' : undefined}>{rotuloSituacao(e).toLowerCase()}</small>
}
