import { useLocais } from '../lib/locais'
import { useEffect, useState, type FormEvent } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { CATEGORIAS, falta, incompletos, mudancas, sugerirCategoria, type Falta, type Rascunho } from '../lib/completar'
import { cliente, enviarFoto } from '../lib/dados'
import { marcarDigitado } from '../lib/guarda'
import { Icone } from '../lib/icones'
import { comprimirFoto } from '../lib/imagem'
import { comemorar } from '../lib/efeitos'
import { avisar } from '../lib/interacao'
import { corDe } from '../lib/cores'
import { Anel } from './Anel'

const FALTAS: [Falta, string][] = [['valor', 'Sem valor'], ['local', 'Sem local'], ['categoria', 'Sem categoria'], ['foto', 'Sem foto']]

/** Preencher valor, local e foto de vários itens sem abrir um por um. */
export function Completar({ ctx, abrir }: { ctx: Contexto; abrir: (v: Vista) => void }) {
  const [filtro, setFiltro] = useState<Falta | 'tudo'>('tudo')
  const [rascunhos, setRascunhos] = useState<Record<string, Rascunho>>({})
  const [localTodos, setLocalTodos] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [erro, setErro] = useState('')

  const pendentes = incompletos(ctx.equipamentos)
  const total = ctx.equipamentos.filter(e => e.situacao !== 'baixado').length
  const prontos = total - pendentes.length
  const feito = total ? Math.round((prontos / total) * 100) : 100
  const filtrados = filtro === 'tudo' ? pendentes : pendentes.filter(e => falta(e, filtro))
  const [quantos, setQuantos] = useState(20)
  const lista = filtrados.slice(0, quantos)
  const { locais: cadastrados } = useLocais(ctx.vinculo.ministerio.id)
  const locais = [...new Set([...(cadastrados ?? []).map(l => l.nome), ...ctx.equipamentos.map(e => e.local).filter(Boolean) as string[]])].sort()
  const semLocal = pendentes.filter(e => falta(e, 'local'))
  const mexidos = Object.entries(rascunhos).filter(([, r]) => r.valor?.trim() || r.local?.trim() || r.categoria?.trim())

  const palpites = pendentes.flatMap(e => {
    const c = falta(e, 'categoria') && !rascunhos[e.id]?.categoria ? sugerirCategoria(e.nome) : null
    return c ? [[e.id, c] as const] : []
  })

  useEffect(() => { marcarDigitado(mexidos.length > 0) }, [mexidos.length])
  useEffect(() => () => marcarDigitado(false), [])

  if (!ctx.podeEditar) return <div className="card"><p>Seu papel neste ministério só permite consultar, ou você está sem conexão.</p></div>

  const escrever = (id: string, r: Rascunho) => setRascunhos(x => ({ ...x, [id]: { ...x[id], ...r } }))

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const lote = mexidos.map(([id, r]) => ({ id, ...mudancas(r) }))
    const ruim = lote.find(p => p.erro)
    if (ruim) return setErro(`${ctx.equipamentos.find(e => e.id === ruim.id)?.nome}: ${ruim.erro}`)
    setOcupado('salvar')
    let feitos = 0
    for (const p of lote) {
      const { error } = await cliente().from('equipamentos').update(p.dados).eq('id', p.id)
      if (error) { setErro(`Salvei ${feitos} de ${lote.length}. Tente de novo os que ficaram.`); break }
      feitos++
      setRascunhos(x => Object.fromEntries(Object.entries(x).filter(([id]) => id !== p.id)))
    }
    await ctx.recarregar()
    setOcupado('')
    if (feitos) comemorar()
    if (feitos) avisar(feitos === 1 ? '1 item salvo' : `${feitos} itens salvos`)
  }

  async function foto(id: string, arquivo: File | undefined) {
    if (!arquivo) return
    setErro('')
    setOcupado(id)
    try {
      const path = await enviarFoto(ctx.vinculo.ministerio.id, id, await comprimirFoto(arquivo))
      const { error } = await cliente().from('equipamentos').update({ foto_path: path }).eq('id', id)
      if (error) throw error
      await ctx.recarregar()
      avisar('Foto salva')
    } catch {
      setErro('Não foi possível enviar a foto. Tente de novo.')
    }
    setOcupado('')
  }

  return (
    <>
      <h1>Completar cadastro</h1>
      {pendentes.length === 0 ? (
        <div className="card linha-vazia"><span className="icone-caixa"><Icone nome="certo" /></span><p>Todos os itens têm valor, local, categoria e foto.</p></div>
      ) : (
        <>
          <section className="card completo" aria-label="Quanto já está completo">
            <Anel fatias={[{ cor: '#2dd4bf', peso: prontos }, { cor: 'var(--primary-soft)', peso: pendentes.length }]} numero={`${feito}%`} legenda="completo" />
            <div><h2>{pendentes.length === 1 ? 'Falta 1 item' : `Faltam ${pendentes.length} itens`}</h2>
              <p className="muted">{prontos} de {total} já têm valor, local, categoria e foto.</p></div>
          </section>
          <div className="faltas" role="group" aria-label="Mostrar">
            {([['tudo', 'Tudo'], ...FALTAS] as [Falta | 'tudo', string][]).map(([k, r]) => (
              <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>
                <b>{k === 'tudo' ? pendentes.length : pendentes.filter(e => falta(e, k)).length}</b><span>{r}</span>
              </button>
            ))}
          </div>
          {palpites.length > 0 && (
            <div className="card todos-local">
              <p><strong>Posso sugerir a categoria de {palpites.length} {palpites.length === 1 ? 'item' : 'itens'}</strong> pelo nome. Você confere e salva.</p>
              <button className="btn btn-sec" onClick={() => { palpites.forEach(([id, categoria]) => escrever(id, { categoria })); avisar('Preenchido. Confira e salve.') }}>Sugerir categorias</button>
            </div>
          )}
          <datalist id="categorias">{[...new Set([...CATEGORIAS, ...ctx.equipamentos.map(e => e.categoria).filter(Boolean) as string[]])].map(c => <option key={c} value={c} />)}</datalist>
          {semLocal.length > 1 && (
            <div className="card todos-local">
              <label>Mesmo local para os {semLocal.length} itens sem local
                <input list="locais" value={localTodos} onChange={e => setLocalTodos(e.target.value)} placeholder="Sala de mídia" /></label>
              <button className="btn btn-sec" disabled={!localTodos.trim()}
                onClick={() => { semLocal.forEach(e => escrever(e.id, { local: localTodos })); avisar('Preenchido. Confira e salve.') }}>Preencher</button>
            </div>
          )}
          <datalist id="locais">{locais.map(l => <option key={l} value={l} />)}</datalist>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <form onSubmit={salvar} noValidate>
            <ul className="completar linhas">{lista.map(e => (
              <li key={e.id} className="card">
                <div className="completar-topo">
                  <span className="bolinha sigla" style={{ ['--cat' as string]: corDe(e.categoria) }} aria-hidden="true">{e.nome.slice(0, 2)}</span>
                  <span><button type="button" className="link" onClick={() => abrir({ t: 'detalhe', id: e.id })}>{e.nome}</button>
                    <small className="muted">{e.codigo ?? (e.tipo === 'consumivel' ? `${e.quantidade} un.` : 'sem etiqueta')}</small></span>
                </div>
                <div className="campos">
                  {falta(e, 'valor') ? <label>Valor<input inputMode="decimal" aria-label={`Valor de ${e.nome}`} placeholder={e.tipo === 'consumivel' ? 'por unidade' : '0,00'}
                    value={rascunhos[e.id]?.valor ?? ''} onChange={ev => escrever(e.id, { valor: ev.target.value })} /></label> : <span className="ja">✓ Valor</span>}
                  {falta(e, 'local') ? <label>Local<input list="locais" aria-label={`Local de ${e.nome}`} placeholder="Escolher"
                    value={rascunhos[e.id]?.local ?? ''} onChange={ev => escrever(e.id, { local: ev.target.value })} /></label> : <span className="ja">✓ Local</span>}
                  {falta(e, 'categoria') ? <label>Categoria<input list="categorias" aria-label={`Categoria de ${e.nome}`} placeholder="Escolher"
                    value={rascunhos[e.id]?.categoria ?? ''} onChange={ev => escrever(e.id, { categoria: ev.target.value })} /></label> : <span className="ja">✓ Categoria</span>}
                  {falta(e, 'foto') ? <label className="btn btn-sec foto-botao"><Icone nome="imagem" tamanho={18} />{ocupado === e.id ? 'Enviando…' : 'Foto'}
                    <input type="file" accept="image/*" disabled={!!ocupado} aria-label={`Foto de ${e.nome}`} onChange={ev => { void foto(e.id, ev.target.files?.[0]); ev.target.value = '' }} /></label> : <span className="ja">✓ Foto</span>}
                </div>
              </li>
            ))}</ul>
            {filtrados.length > lista.length && <button type="button" className="btn btn-sec mostrar-mais" onClick={() => setQuantos(q => q + 20)}>Mostrar mais ({filtrados.length - lista.length})</button>}
            {mexidos.length > 0 && <button className="btn salvar-fixo" disabled={!!ocupado} aria-busy={ocupado === 'salvar'}>{ocupado === 'salvar' ? 'Salvando…' : `Salvar ${mexidos.length} ${mexidos.length === 1 ? 'item' : 'itens'}`}</button>}
          </form>
        </>
      )}
    </>
  )
}
