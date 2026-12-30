import { useCallback, useEffect, useState } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { carregarDocumentos, cliente, enviarDocumento, excluirDocumento, limparArquivos, urlAssinada } from '../lib/dados'
import { CATEGORIA_DOC, CONSERVACAO, dataBR, emAtraso, estadoLimpeza, estadoManutencao, moeda, tamanhoLegivel } from '../lib/formato'
import type { Documento, Equipamento } from '../lib/tipos'
import { Historico } from './Historico'
import { Movimentar } from './Movimentar'
import { Recolher } from './Recolher'
import { ReservasEquipamento } from './Reservas'
import { SeloGarantia, SeloManutencao, SeloSituacao } from './Selos'
import { Icone } from '../lib/icones'
import { corDe } from '../lib/cores'
import { iconeDe } from '../lib/aparencia'
import { Seletor } from './Seletor'
import { onde } from '../lib/ligados'
import { useLocais } from '../lib/locais'
import { avisar, confirmar } from '../lib/interacao'

export function Detalhe({ ctx, e, setVista, lido }: { ctx: Contexto; e: Equipamento; setVista: (v: Vista) => void; lido?: boolean }) {
  const podeMexer = ctx.podeItem(e)
  const { locais } = useLocais(ctx.vinculo.ministerio.id)
  const trocaLocal = podeMexer && e.situacao !== 'baixado' && !!locais
  const [foto, setFoto] = useState<string | null>(null)
  const [docs, setDocs] = useState<Documento[] | null>(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [versao, setVersao] = useState(0)
  const [categoria, setCategoria] = useState<Documento['categoria']>('nota_fiscal')
  const anexos = ctx.equipamentos.filter(x => x.anexado_a === e.id)
  // Itens soltos que podem passar a ficar dentro deste (cada um continua com o próprio cadastro).
  const soltos = e.tipo === 'patrimonio' && !e.anexado_a ? ctx.equipamentos.filter(x => x.id !== e.id && !x.anexado_a && x.situacao !== 'baixado' && ctx.podeItem(x) && !ctx.equipamentos.some(y => y.anexado_a === x.id)) : []
  const emprestimo = ctx.emprestimos.find(x => x.equipamento_id === e.id)
  const quemTem = emprestimo?.membro_id ? ctx.membros.find(m => m.id === emprestimo.membro_id)?.nome : undefined
  const kit = e.anexado_a ? ctx.equipamentos.find(x => x.id === e.anexado_a) : undefined

  async function ligar(id: string) {
    setErro('')
    const { data, error } = await cliente().from('equipamentos').update({ anexado_a: e.id, emprestavel: false }).eq('id', id).select('id')
    if (error || !data?.length) return setErro('Não foi possível vincular esse item.')
    avisar('Item vinculado')
    await ctx.recarregar()
  }

  async function desvincular(x: typeof e) {
    if (!await confirmar(`Desvincular "${x.nome}"? Ele continua cadastrado, só fica separado.`, 'Desvincular')) return
    setErro('')
    const { data, error } = await cliente().from('equipamentos').update({ anexado_a: null }).eq('id', x.id).select('id')
    if (error || !data?.length) return setErro('Não foi possível desvincular.')
    avisar('Item desvinculado')
    await ctx.recarregar()
  }

  const carregarDocs = useCallback(async () => {
    try { setDocs(await carregarDocumentos(e.id)) } catch { setErro('Não foi possível carregar os documentos.') }
  }, [e.id])

  useEffect(() => { void carregarDocs() }, [carregarDocs])
  useEffect(() => {
    let vivo = true
    if (e.foto_path) void urlAssinada('fotos', e.foto_path).then(u => { if (vivo) setFoto(u) })
    return () => { vivo = false }
  }, [e.foto_path])

  async function anexar(arquivo: File | undefined) {
    if (!arquivo) return
    setErro('')
    setEnviando(true)
    try {
      await enviarDocumento(ctx.vinculo.ministerio.id, e.id, arquivo, categoria)
      await carregarDocs()
      setVersao(v => v + 1)
    } catch (x) {
      setErro((x as Error).message.startsWith('Use') || (x as Error).message.startsWith('O arquivo') ? (x as Error).message : 'Não foi possível enviar o documento. Tente de novo.')
    }
    setEnviando(false)
  }

  async function abrirDoc(d: Documento) {
    const url = await urlAssinada('documentos', d.path, 300)
    if (url) window.open(url, '_blank', 'noopener')
    else setErro('Não foi possível abrir o documento.')
  }

  async function removerDoc(d: Documento) {
    if (!await confirmar(`Excluir o documento "${d.nome}"?`, 'Excluir', true)) return
    try { await excluirDocumento(d); await carregarDocs(); setVersao(v => v + 1); avisar('Documento excluído') } catch { setErro('Não foi possível excluir o documento.') }
  }

  async function excluir() {
    if (!await confirmar(`Excluir "${e.nome}" definitivamente? Fotos, documentos e histórico dele também serão apagados.`, 'Excluir', true)) return
    try {
      await limparArquivos(e)
      const { error } = await cliente().from('equipamentos').delete().eq('id', e.id)
      if (error) throw error
      await ctx.recarregar()
      avisar('Equipamento excluído')
      setVista({ t: 'lista' })
    } catch { setErro('Não foi possível excluir. Só administradores podem excluir.') }
  }

  async function limpou() {
    const { error } = await cliente().from('equipamentos').update({ ultima_limpeza: new Date().toLocaleDateString('en-CA') }).eq('id', e.id)
    if (error) return setErro('Não foi possível registrar a limpeza.')
    await ctx.recarregar()
    setVersao(v => v + 1)
    avisar('Limpeza registrada')
  }
  const limpeza = estadoLimpeza(e)

  async function mudarLocal(local: string) {
    if (local === (e.local ?? '')) return
    setErro('')
    // O que está vinculado anda junto. O lugar exato antigo deixa de valer.
    const ids = [e.id, ...anexos.filter(a => ctx.podeItem(a)).map(a => a.id)]
    const { data, error } = await cliente().from('equipamentos').update({ local: local || null, ponto: null }).in('id', ids).select('id')
    if (error || !data?.length) return setErro('Não foi possível trocar o local.')
    await ctx.recarregar()
    setVersao(v => v + 1)
    avisar(ids.length > 1 ? 'Local trocado, junto com os itens vinculados' : 'Local trocado')
  }

  async function marcarUso(no_uso: boolean) {
    if (no_uso === e.no_uso) return
    const { error } = await cliente().from('equipamentos').update({ no_uso }).eq('id', e.id)
    if (error) return setErro('Não foi possível salvar.')
    await ctx.recarregar()
    setVersao(v => v + 1)
    avisar(no_uso ? 'Marcado como em uso' : 'Marcado como guardado')
  }

  const linhas: [string, string][] = [
    ...(e.origem === 'doado' ? [['Doado por', e.doador ?? 'não informado'] as [string, string]] : e.origem === 'comprado' ? [['Como chegou', 'Comprado'] as [string, string]] : []),
    ['Marca', e.marca ?? '—'], ['Modelo', e.modelo ?? '—'],
    ...(e.tipo === 'patrimonio' ? [['Número de série', e.numero_serie ?? '—'] as [string, string]] : []),
    ['Compra', dataBR(e.data_compra)],
    ...(e.manutencao_cada_dias ? [['Garantia até', dataBR(e.garantia_ate)] as [string, string]] : []),
    ...(e.manutencao_cada_dias ? [['Revisão', `a cada ${e.manutencao_cada_dias} dias · próxima ${dataBR(estadoManutencao(e).proxima)}`] as [string, string]] : []),
    ...(e.ultima_manutencao ? [['Última manutenção', dataBR(e.ultima_manutencao)] as [string, string]] : []),
  ]

  return (
    <>
      <button className="btn btn-sec" onClick={() => setVista({ t: 'lista' })}>← Estoque</button>
      {lido && <section className="card lido no-print" aria-label="Etiqueta lida">
        <p><strong>Etiqueta lida:</strong> {e.nome}. O que fazer?</p>
        <div className="acoes">
          {podeMexer && e.tipo === 'patrimonio' && e.situacao === 'disponivel' && typeof e.no_uso === 'boolean' &&
            <button className="btn" onClick={() => void marcarUso(!e.no_uso)}>{e.no_uso ? 'Guardar' : 'Marcar em uso'}</button>}
          <button className="btn btn-sec" onClick={() => { const aba = document.getElementById('aba-mov') as HTMLDetailsElement | null; if (aba) aba.open = true; aba?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>{e.situacao === 'em_uso' ? 'Devolver' : 'Emprestar'}</button>
          {podeMexer && <button className="btn btn-sec" onClick={() => setVista({ t: 'form', id: e.id })}>Editar</button>}
        </div>
      </section>}
      <div className="detalhe ficha">
        {foto
          ? <img className="foto" src={foto} alt={`Foto de ${e.nome}`} />
          : <div className="foto foto-vazia" style={{ ['--cat' as string]: corDe(e.categoria) }} aria-hidden="true"><Icone nome={iconeDe(e.categoria, e.tipo)} /></div>}
        <div>
          <p className="muted">{e.codigo ?? (e.tipo === 'consumivel' ? 'Consumível' : 'Sem etiqueta')}</p>
          <h1>{e.nome}</h1>
          <p className="muted onde"><Icone nome="local" tamanho={15} />{[trocaLocal ? e.ponto : onde(e), e.categoria, e.conservacao !== 'nao_informado' ? CONSERVACAO[e.conservacao] : null].filter(Boolean).join(' · ') || 'Local do item'}</p>
          {trocaLocal && <div className="troca-local">
            <span>Local</span>
            <Seletor aria-label="Trocar local" value={e.local ?? ''} onChange={ev => void mudarLocal(ev.target.value)}>
              <option value="">Sem local</option>
              {[...new Set([...locais!.map(l => l.nome), ...(e.local ? [e.local] : [])])].map(n => <option key={n} value={n}>{n}</option>)}
            </Seletor>
          </div>}
          <p className="selos"><SeloSituacao e={e} /><SeloGarantia e={e} /><SeloManutencao e={e} />{e.emprestavel && <span className="selo selo-info">Emprestável</span>}
            {e.tipo === 'consumivel' && <span className="selo selo-neutro">{e.quantidade} em estoque{e.quantidade_minima != null ? ` (mín. ${e.quantidade_minima})` : ''}</span>}</p>
          <div className="numeros">
            <div><small>{e.tipo === 'consumivel' ? 'Por unidade' : 'Valor'}</small><b className="valor">{moeda(e.valor_centavos)}</b></div>
            <div><small>Cadastrado</small><b>{e.criado_em ? new Date(e.criado_em).toLocaleDateString('pt-BR') : '—'}</b></div>
            {(e.manutencao_cada_dias || e.garantia_ate) && <div><small>{e.manutencao_cada_dias ? 'Revisão' : 'Garantia'}</small><b>{dataBR(e.manutencao_cada_dias ? estadoManutencao(e).proxima : e.garantia_ate)}</b></div>}
          </div>
          {emprestimo && (
            <p className={emAtraso(emprestimo.devolucao_prevista) ? 'erro' : 'com-quem'}>
              Com {quemTem ?? 'alguém'}{emprestimo.local_destino ? ` em ${emprestimo.local_destino}` : ''} desde {new Date(emprestimo.retirado_em).toLocaleDateString('pt-BR')}
              {emprestimo.devolucao_prevista && ` · devolução prevista ${dataBR(emprestimo.devolucao_prevista.slice(0, 10))}${emAtraso(emprestimo.devolucao_prevista) ? ' (em atraso)' : ''}`}
            </p>
          )}
          {podeMexer && e.tipo === 'patrimonio' && e.situacao === 'disponivel' && typeof e.no_uso === 'boolean' && (
            <div className="uso" role="group" aria-label="Guardado ou em uso">
              <button aria-pressed={!e.no_uso} onClick={() => void marcarUso(false)}>Guardado</button>
              <button aria-pressed={e.no_uso} onClick={() => void marcarUso(true)}>Em uso</button>
            </div>
          )}
          {podeMexer && (
            <div className="acoes">
              <button className="btn" onClick={() => setVista({ t: 'form', id: e.id })}>Editar</button>
              {e.codigo && ctx.imprimirEtiqueta && <button className="btn btn-sec" onClick={() => ctx.imprimirEtiqueta!(e.id)}>Imprimir etiqueta</button>}
              {e.tipo === 'patrimonio' && !e.anexado_a && <button className="btn btn-sec" onClick={() => setVista({ t: 'form', anexarA: e.id })}>+ Cadastrar item vinculado</button>}
              {ctx.ehAdmin && <button className="btn btn-sec perigo" onClick={excluir}>Excluir</button>}
              {!e.foto_path && <button className="btn btn-sec" onClick={() => setVista({ t: 'form', id: e.id })}>Adicionar foto</button>}
            </div>
          )}
        </div>
      </div>

      <div className="colunas">
      <div>
      {(kit || anexos.length > 0 || (podeMexer && soltos.length > 0)) && (
        <Recolher titulo={kit ? 'Vinculado a' : `Itens vinculados${anexos.length ? ` (${anexos.length})` : ''}`} icone="estoque">
        <section className="card vinculos" aria-label="Itens vinculados">
          {kit && <div className="vinculo"><button onClick={() => setVista({ t: 'detalhe', id: kit.id })}><strong>{kit.codigo ? `${kit.codigo} · ` : ''}{kit.nome}</strong><span className="muted">{onde(kit)}</span></button>
            {podeMexer && <button className="btn btn-sec" onClick={() => void desvincular(e)}>Desvincular</button>}</div>}
          {anexos.map(a => (
            <div key={a.id} className="vinculo"><button onClick={() => setVista({ t: 'detalhe', id: a.id })}><strong>{a.nome}</strong><span className="muted">{a.codigo ?? `${a.quantidade} un.`} · {onde(a)}</span></button>
              {podeMexer && ctx.podeItem(a) && <button className="btn btn-sec" onClick={() => void desvincular(a)}>Desvincular</button>}</div>))}
          {podeMexer && soltos.length > 0 && <label>Vincular um item que já existe
            <Seletor value="" onChange={ev => { if (ev.target.value) void ligar(ev.target.value) }}>
              <option value="">Escolher…</option>
              {soltos.map(x => <option key={x.id} value={x.id}>{x.codigo ? `${x.codigo} · ` : ''}{x.nome}</option>)}
            </Seletor></label>}
        </section>
        </Recolher>
      )}
      <Recolher id="aba-mov" titulo="Movimentar" icone="emprestimos"><Movimentar ctx={ctx} e={e} aoRegistrar={() => setVersao(v => v + 1)} /></Recolher>
      {e.limpeza_cada_dias && e.situacao !== 'baixado' && (
        <Recolher titulo={limpeza.dias != null && limpeza.dias <= 0 ? 'Limpeza · pendente' : 'Limpeza'} icone="certo" aberto={limpeza.dias != null && limpeza.dias <= 0}>
        <section className={`card limpeza limpeza-${limpeza.tipo}`} aria-label="Limpeza">
          <p><strong>{limpeza.dias == null ? '—' : limpeza.dias < 0 ? `Atrasada há ${-limpeza.dias} ${limpeza.dias === -1 ? 'dia' : 'dias'}` : limpeza.dias === 0 ? 'É hoje' : `Em ${limpeza.dias} ${limpeza.dias === 1 ? 'dia' : 'dias'}`}</strong></p>
          <progress max={e.limpeza_cada_dias} value={Math.min(e.limpeza_cada_dias, Math.max(0, e.limpeza_cada_dias - (limpeza.dias ?? 0)))} aria-label="Tempo até a próxima limpeza" />
          <p className="muted">A cada {e.limpeza_cada_dias} dias · última: {e.ultima_limpeza ? dataBR(e.ultima_limpeza) : 'nunca marcada'}</p>
          {podeMexer && <button className="btn btn-sec" onClick={() => void limpou()}>Marquei a limpeza</button>}
        </section>
        </Recolher>
      )}
      {(linhas.some(([, v]) => v !== '—') || e.link || e.observacoes) && (
        <Recolher titulo="Informações" icone="documento">
        <section className="card" aria-label="Informações">
          {linhas.some(([, v]) => v !== '—') && <dl className="dados">{linhas.filter(([, v]) => v !== '—').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          {e.link && <p><a href={e.link} target="_blank" rel="noopener noreferrer">Abrir link</a></p>}
          {e.observacoes && <p>{e.observacoes}</p>}
        </section>
        </Recolher>
      )}

      </div>
      <div>
      <Recolher titulo="Reservar" icone="agenda"><ReservasEquipamento ctx={ctx} e={e} /></Recolher>

      <Recolher titulo={docs?.length ? `Documentos (${docs.length})` : 'Documentos'} icone="documento">
      <section className="card" aria-labelledby="h-docs">
        <h2 id="h-docs">Documentos</h2>
        {docs === null && <p className="muted" role="status">Carregando…</p>}
        {docs?.length === 0 && <p className="muted">Nenhum documento anexado.</p>}
        {docs && docs.length > 0 && <ul className="lista">{docs.map(d => (
          <li key={d.id} className="doc">
            <button className="linha" onClick={() => void abrirDoc(d)}>
              <span className="icone-caixa"><Icone nome={d.mime === 'application/pdf' ? 'documento' : 'imagem'} /></span>
              <span className="linha-corpo"><strong>{d.nome}</strong><span className="muted">{CATEGORIA_DOC[d.categoria]} · {tamanhoLegivel(d.tamanho)} · {new Date(d.criado_em).toLocaleDateString('pt-BR')}</span></span>
            </button>
            {podeMexer && <button className="btn btn-sec" aria-label={`Excluir ${d.nome}`} onClick={() => void removerDoc(d)}>Excluir</button>}
          </li>))}</ul>}
        {podeMexer && (
          <div className="envio">
            <label>Tipo do documento
              <Seletor value={categoria} onChange={ev => setCategoria(ev.target.value as Documento['categoria'])}>
                {Object.entries(CATEGORIA_DOC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>
            </label>
            <label>Anexar arquivo (PDF ou imagem, até 5 MB)
              <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={enviando}
                onChange={ev => { void anexar(ev.target.files?.[0]); ev.target.value = '' }} />
            </label>
            {enviando && <p className="muted" role="status">Enviando…</p>}
          </div>
        )}
      </section>
      </Recolher>
      <Recolher titulo="Histórico" icone="inventario"><Historico ctx={ctx} e={e} versao={versao} /></Recolher>
      </div>
      </div>
      {ctx.ehAdmin && !podeMexer && <button className="excluir-item" onClick={excluir}>Excluir este item</button>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </>
  )
}
