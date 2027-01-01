import { useState } from 'react'
import { Grupos } from './Grupos'
import { ProximaEscala } from './ProximaEscala'
import { Mural } from './Mural'
import { Painel } from './Painel'
import { OutrosMinisterios, Pedidos } from './Acessos'
import type { Contexto, Vista } from '../lib/contexto'
import { dataBR, emAtraso, estadoGarantia, estadoLimpeza, estadoManutencao, estoqueBaixo, moeda } from '../lib/formato'
import { incompletos } from '../lib/completar'
import { faltaPatrimoniar } from '../lib/equipamentos'
import { partesDoValor, valorEmEstoque } from '../lib/totais'
import { Icone, type NomeIcone } from '../lib/icones'
import { alternarValores, useComputador, useContador, valoresOcultos } from '../lib/movimento'

interface Alerta { chave: string; id: string; icone: NomeIcone; nome: string; texto: string; selo: string; tom: 'perigo' | 'aviso' }

export function Inicio({ ctx, abrir, ir }: { ctx: Contexto; abrir: (v: Vista) => void; ir: (r: 'estoque' | 'emprestimos' | 'inventario' | 'completar' | 'escalas') => void }) {
  const computador = useComputador()
  const todos = ctx.equipamentos
  const faltando = incompletos(todos).length
  const [oculto, setOculto] = useState(valoresOcultos)
  const [todosAlertas, setTodosAlertas] = useState(false)
  const pendentes = ctx.podeEditar ? faltaPatrimoniar(todos, ctx.limite) : []
  const pat = todos.filter(e => e.tipo === 'patrimonio')
  const conta = (s: string) => pat.filter(e => e.situacao === s).length
  const disponiveis = conta('disponivel'), emUso = conta('em_uso'), manutencao = conta('manutencao')
  const valor = valorEmEstoque(todos)
  const valorAnimado = useContador(valor)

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

  return (
    <>
      <h1 className="titulo-inicio">Início</h1>
      {computador && <p className="hoje">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
      {computador && ctx.algumEquip && <div className="indicadores">
        {([['Itens cadastrados', todos.length, 'estoque'], ['Disponíveis', disponiveis, 'certo'], ['Emprestados', emUso, 'emprestimos'], ['Em manutenção', manutencao, 'inventario']] as const).map(([rotulo, n, icone]) => (
          <button key={rotulo} className="card" onClick={() => ir('estoque')}><span className="icone-caixa"><Icone nome={icone} /></span><span><strong>{n}</strong><span className="muted">{rotulo}</span></span></button>
        ))}
      </div>}
      <div className="painel">
      <div>
      {!ctx.offline && ctx.vinculo.membroId && <ProximaEscala ctx={ctx} abrir={() => ir('escalas')} />}
      {!ctx.offline && <Mural ctx={ctx} abrir={() => ir('escalas')} />}
      {ctx.algumEquip && <section className="panorama" aria-label="Resumo do patrimônio">
        <p>Patrimônio do ministério</p>
        <div className="panorama-valor">
          <strong className="valor" aria-hidden="true">{partesDoValor(moeda(valorAnimado))[0]}<span>{partesDoValor(moeda(valorAnimado))[1]}</span></strong>
          <span className="so-leitor">{oculto ? 'Valor escondido' : moeda(valor)}</span>
          <button className="olho" aria-label={oculto ? 'Mostrar valores' : 'Esconder valores'} aria-pressed={oculto} onClick={() => setOculto(alternarValores())}><Icone nome={oculto ? 'olho_fechado' : 'olho'} /></button>
        </div>
        <div className="situacoes">
          <button className="f-ok" onClick={() => abrir({ t: 'lista', situacao: 'disponivel' })}><b>{disponiveis} de {pat.length}</b><span>{pat.length === 1 ? 'item pronto' : 'itens prontos'} para usar</span></button>
          <button className="f-uso" onClick={() => abrir({ t: 'lista', situacao: 'em_uso' })}><span>Emprestados</span><b>{emUso}</b></button>
          <button className="f-man" onClick={() => abrir({ t: 'lista', situacao: 'manutencao' })}><span>Em manutenção</span><b>{manutencao}</b></button>
        </div>
      </section>}
      {ctx.ehAdmin && <Pedidos ministerioId={ctx.vinculo.ministerio.id} />}
      <div className="acoes-rapidas">
        {ctx.algumEquip
          ? <button className="acao" onClick={() => abrir({ t: 'form' })}><Icone nome="mais_item" />Cadastrar</button>
          : <button className="acao" onClick={() => ir('estoque')}><Icone nome="estoque" />Estoque</button>}
        <button className="acao" onClick={() => ir('escalas')}><Icone nome="escalas" />Escalas</button>
        {ctx.algumEquip && <button className="acao" onClick={() => ir('emprestimos')}><Icone nome="emprestimos" />Empréstimos</button>}
        {ctx.algumEquip && <button className="acao" onClick={() => ir('inventario')}><Icone nome="inventario" />Inventário</button>}
      </div>
      </div>
      {ctx.algumEquip && ((ctx.podeEditar && faltando > 0) || pendentes.length > 0 || alertas.length > 0 || computador) && <section aria-label="Pendências">
        {ctx.podeEditar && faltando > 0 && <button className="card cadastro atalho-completar" onClick={() => ir('completar')}>
          <span><strong>Cadastro: {todos.length - faltando} de {todos.length} completos</strong><em>Completar</em></span>
          <i aria-hidden="true"><b style={{ width: `${Math.max(3, Math.round(((todos.length - faltando) / todos.length) * 100))}%` }} /></i>
          <span className="muted">Falta valor, local, categoria ou foto</span>
        </button>}
        {pendentes.length > 0 && <details className="card patrimoniar">
          <summary><strong>{pendentes.length} {pendentes.length === 1 ? 'item falta' : 'itens faltam'} patrimoniar</strong><span className="muted">A partir de {moeda(ctx.limite)}: etiqueta e foto</span></summary>
          <ul className="lista">{pendentes.map(e => (
            <li key={e.id}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: e.id })}>
              <span className="linha-corpo"><strong>{e.nome}</strong><span className="muted">Falta {[e.tipo !== 'patrimonio' || !e.codigo ? 'etiqueta' : null, !e.foto_path ? 'foto' : null].filter(Boolean).join(' e ')}</span></span>
              <span className="valor">{moeda(e.valor_centavos)}</span></button></li>
          ))}</ul>
        </details>}
        {alertas.length > 0 && <>
          <h2 className="secao-titulo">Precisa de atenção</h2>
          <ul className="lista">{alertas.slice(0, todosAlertas ? alertas.length : computador ? 5 : 4).map(a => (
            <li key={a.chave}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: a.id })}>
              <span className="icone-caixa"><Icone nome={a.icone} /></span>
              <span className="linha-corpo"><strong>{a.nome}</strong><span className="muted">{a.texto}</span></span>
              <span className={`selo selo-${a.tom}`}>{a.selo}</span></button></li>
          ))}</ul>
          {alertas.length > (computador ? 5 : 4) && <button className="link" aria-expanded={todosAlertas} onClick={() => setTodosAlertas(x => !x)}>{todosAlertas ? 'Mostrar menos' : `Ver todos (${alertas.length})`}</button>}
        </>}
        {computador && alertas.length === 0 && <div className="card linha-vazia"><span className="icone-caixa"><Icone nome="certo" /></span><p className="muted">Tudo em dia: nada atrasado, vencendo ou em falta.</p></div>}
      </section>}
      </div>
      {ctx.algumEquip && todos.length > 0 && <><Grupos itens={todos} abrir={abrir} completar={ctx.podeEditar ? () => ir('completar') : undefined} /><Painel ctx={ctx} abrir={abrir} /></>}
      {!ctx.vinculo.pastor && !ctx.offline && <OutrosMinisterios />}
      {todos.length === 0 && ctx.podeEditar && <div className="card"><p>Comece cadastrando seu primeiro equipamento.</p>
        <button className="btn" onClick={() => abrir({ t: 'form' })}>Cadastrar equipamento</button></div>}
    </>
  )
}
