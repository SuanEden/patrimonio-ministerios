import { useState } from 'react'
import { Anel } from './Anel'
import { Painel } from './Painel'
import type { Contexto, Vista } from '../lib/contexto'
import { dataBR, emAtraso, estadoGarantia, estadoManutencao, estoqueBaixo, moeda } from '../lib/formato'
import { incompletos } from '../lib/completar'
import { Icone, type NomeIcone } from '../lib/icones'
import { alternarValores, useComputador, useContador, valoresOcultos } from '../lib/movimento'

interface Alerta { chave: string; id: string; icone: NomeIcone; nome: string; texto: string; selo: string; tom: 'perigo' | 'aviso' }

export function Inicio({ ctx, abrir, ir }: { ctx: Contexto; abrir: (v: Vista) => void; ir: (r: 'escanear' | 'estoque' | 'orcamentos' | 'completar') => void }) {
  const computador = useComputador()
  const todos = ctx.equipamentos
  const faltando = incompletos(todos).length
  const [oculto, setOculto] = useState(valoresOcultos)
  const pat = todos.filter(e => e.tipo === 'patrimonio')
  const conta = (s: string) => pat.filter(e => e.situacao === s).length
  const disponiveis = conta('disponivel'), emUso = conta('em_uso'), manutencao = conta('manutencao')
  const valor = todos.reduce((s, e) => s + (e.valor_centavos ?? 0) * (e.tipo === 'consumivel' ? e.quantidade : 1), 0)
  const valorAnimado = useContador(valor)
  const itensAnimados = useContador(todos.length)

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
    ...todos.filter(estoqueBaixo).map((e): Alerta => ({
      chave: `bx-${e.id}`, id: e.id, icone: 'consumivel', nome: e.nome, tom: 'aviso', selo: `${e.quantidade} un.`, texto: `Estoque baixo (mínimo ${e.quantidade_minima})`,
    })),
  ]

  return (
    <>
      <h1 className="so-leitor">Início</h1>
      {computador && <div className="indicadores">
        {([['Itens cadastrados', todos.length, 'estoque'], ['Disponíveis', disponiveis, 'certo'], ['Em uso', emUso, 'emprestimos'], ['Em manutenção', manutencao, 'inventario']] as const).map(([rotulo, n, icone]) => (
          <button key={rotulo} className="card" onClick={() => ir('estoque')}><span className="icone-caixa"><Icone nome={icone} /></span><span><strong>{n}</strong><span className="muted">{rotulo}</span></span></button>
        ))}
      </div>}
      <div className="painel">
      <div>
      <section className="heroi" aria-label="Resumo do patrimônio">
        <div className="heroi-topo">
          <p>Valor do patrimônio</p>
          <button className="olho" aria-label={oculto ? 'Mostrar valores' : 'Esconder valores'} aria-pressed={oculto} onClick={() => setOculto(alternarValores())}><Icone nome={oculto ? 'olho_fechado' : 'olho'} /></button>
        </div>
        <strong className="valor" aria-hidden="true">{moeda(valorAnimado)}</strong><span className="so-leitor">{oculto ? 'Valor escondido' : moeda(valor)}</span>
        <p>{itensAnimados} {todos.length === 1 ? 'item cadastrado' : 'itens cadastrados'}</p>
        {pat.length > 0 && (
          <div className="faixa" aria-hidden="true">
            {disponiveis > 0 && <i className="f-ok" style={{ flex: disponiveis }} />}
            {emUso > 0 && <i className="f-uso" style={{ flex: emUso }} />}
            {manutencao > 0 && <i className="f-man" style={{ flex: manutencao }} />}
          </div>
        )}
        <div className="legenda">
          <span className="f-ok">{disponiveis} {disponiveis === 1 ? 'disponível' : 'disponíveis'}</span><span className="f-uso">{emUso} em uso</span><span className="f-man">{manutencao} em manutenção</span>
        </div>
      </section>
      <div className="acoes-rapidas">
        <button className="acao" onClick={() => ir('escanear')}><Icone nome="escanear" />Escanear</button>
        {ctx.podeEditar
          ? <button className="acao" onClick={() => abrir({ t: 'form' })}><Icone nome="mais_item" />Cadastrar</button>
          : <button className="acao" onClick={() => ir('estoque')}><Icone nome="estoque" />Estoque</button>}
        <button className="acao" onClick={() => ir('orcamentos')}><Icone nome="orcamentos" />Orçamento</button>
      </div>
      </div>
      <section aria-labelledby="h-atencao">
        {ctx.podeEditar && faltando > 0 && <button className="linha atalho-completar" onClick={() => ir('completar')}>
          <span className="icone-caixa"><Icone nome="inventario" /></span>
          <span className="linha-corpo"><strong>Completar cadastro</strong><span className="muted">{faltando} {faltando === 1 ? 'item sem' : 'itens sem'} valor, local ou foto</span></span>
        </button>}
        <h2 id="h-atencao" className="secao-titulo">Precisa de atenção</h2>
        {alertas.length === 0 ? (
          <div className="card linha-vazia"><span className="icone-caixa"><Icone nome="certo" /></span><p className="muted">Tudo em dia: nada atrasado, vencendo ou em falta.</p></div>
        ) : (
          <ul className="lista">{alertas.map(a => (
            <li key={a.chave}><button className="linha" onClick={() => abrir({ t: 'detalhe', id: a.id })}>
              <span className="icone-caixa"><Icone nome={a.icone} /></span>
              <span className="linha-corpo"><strong>{a.nome}</strong><span className="muted">{a.texto}</span></span>
              <span className={`selo selo-${a.tom}`}>{a.selo}</span></button></li>
          ))}</ul>
        )}
      </section>
      </div>
      {todos.length > 0 && <div className={computador ? 'painel' : undefined}><Anel itens={todos} />{computador && <Painel ctx={ctx} abrir={abrir} />}</div>}
      {todos.length === 0 && ctx.podeEditar && <div className="card"><p>Comece cadastrando seu primeiro equipamento.</p>
        <button className="btn" onClick={() => abrir({ t: 'form' })}>Cadastrar equipamento</button></div>}
    </>
  )
}
