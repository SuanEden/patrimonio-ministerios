import { useCallback, useEffect, useState } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { carregarDocumentos, cliente, enviarDocumento, excluirDocumento, limparArquivos, urlAssinada } from '../lib/dados'
import { CATEGORIA_DOC, CONSERVACAO, dataBR, emAtraso, estadoLimpeza, estadoManutencao, moeda, nomePrazo, tamanhoLegivel } from '../lib/formato'
import type { Documento, Equipamento } from '../lib/tipos'
import { Historico } from './Historico'
import { Movimentar } from './Movimentar'
import { ReservasEquipamento } from './Reservas'
import { SeloGarantia, SeloManutencao, SeloSituacao } from './Selos'
import { Icone } from '../lib/icones'
import { corDe } from '../lib/cores'
import { iconeDe } from '../lib/aparencia'
import { Seletor } from './Seletor'
import { onde } from '../lib/ligados'
import { useMiniaturas } from '../lib/miniaturas'
import { Miniatura } from './Miniatura'
import { Formulario } from './Formulario'
import { Manutencao } from './Manutencao'
import { avisar, confirmar, confirmarExclusao } from '../lib/interacao'
import { marcarDigitado } from '../lib/guarda'

export function Detalhe({ ctx, e, setVista, lido }: { ctx: Contexto; e: Equipamento; setVista: (v: Vista) => void; lido?: boolean }) {
  const podeMexer = ctx.podeItem(e)
  const [foto, setFoto] = useState<string | null>(null)
  const [docs, setDocs] = useState<Documento[] | null>(null)
  const [erro, setErro] = useState('')
  const [ampliada, setAmpliada] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [versao, setVersao] = useState(0)
  const [rev, setRev] = useState(0)
  const [abaEscolhida, setAba] = useState('dados')
  const [categoria, setCategoria] = useState<Documento['categoria']>('nota_fiscal')
  const anexos = ctx.equipamentos.filter(x => x.anexado_a === e.id)
  // Itens soltos que podem passar a ficar dentro deste (cada um continua com o próprio cadastro).
  const soltos = e.tipo === 'patrimonio' && !e.anexado_a ? ctx.equipamentos.filter(x => x.id !== e.id && !x.anexado_a && x.situacao !== 'baixado' && ctx.podeItem(x) && !ctx.equipamentos.some(y => y.anexado_a === x.id)) : []
  const fotosPecas = useMiniaturas(anexos.map(a => a.foto_path))
  const podeTerPecas = podeMexer && e.tipo === 'patrimonio' && !e.anexado_a
  const emprestimo = ctx.emprestimos.find(x => x.equipamento_id === e.id)
  const quemTem = emprestimo?.membro_id ? ctx.membros.find(m => m.id === emprestimo.membro_id)?.nome : undefined
  const kit = e.anexado_a ? ctx.equipamentos.find(x => x.id === e.anexado_a) : undefined
  // O item abre só para ver. Quando ele muda (salvou, retirou…), volta a ser só leitura.
  const chave = JSON.stringify([e, anexos.map(a => a.id)])
  const [editandoEm, setEditandoEm] = useState('')
  const editando = podeMexer && editandoEm === chave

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
  }, [e])   // o item recarregado traz a foto nova mesmo com o mesmo caminho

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
    if (!await confirmarExclusao(`Excluir o documento "${d.nome}"?`, 'Excluir')) return
    try { await excluirDocumento(d); await carregarDocs(); setVersao(v => v + 1); avisar('Documento excluído') } catch { setErro('Não foi possível excluir o documento.') }
  }

  async function excluir() {
    if (!await confirmarExclusao(`Excluir "${e.nome}" definitivamente? Fotos, documentos e histórico dele também serão apagados.`, 'Excluir')) return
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


  async function marcarUso(no_uso: boolean) {
    if (no_uso === e.no_uso) return
    const { error } = await cliente().from('equipamentos').update({ no_uso }).eq('id', e.id)
    if (error) return setErro('Não foi possível salvar.')
    await ctx.recarregar()
    setVersao(v => v + 1)
    avisar(no_uso ? 'Marcado como em uso' : 'Marcado como guardado')
  }

  const linhas: [string, string][] = [
    ['Local', onde(e) || '—'], ['Categoria', e.categoria ?? '—'],
    ...(e.origem === 'doado' ? [['Doado por', e.doador ?? 'não informado'] as [string, string]] : e.origem === 'comprado' ? [['Como chegou', 'Comprado'] as [string, string]] : []),
    ['Marca', e.marca ?? '—'], ['Modelo', e.modelo ?? '—'],
    ...(e.tipo === 'patrimonio' ? [['Número de série', e.numero_serie ?? '—'] as [string, string]] : []),
    ['Compra', dataBR(e.data_compra)],
    ...(e.manutencao_cada_dias ? [['Garantia até', dataBR(e.garantia_ate)] as [string, string]] : []),
    ...(e.manutencao_cada_dias ? [['Manutenção', `a cada ${nomePrazo(e.manutencao_cada_dias)} · próxima ${dataBR(estadoManutencao(e).proxima)}`] as [string, string]] : []),
    ...(e.ultima_manutencao ? [['Última manutenção', dataBR(e.ultima_manutencao)] as [string, string]] : []),
  ]

  const temVinculos = !!kit || anexos.length > 0 || podeTerPecas
  const temLimpeza = !!e.limpeza_cada_dias && e.situacao !== 'baixado'
  const temManutencao = e.tipo === 'patrimonio' && e.situacao !== 'baixado' && (podeMexer || !!e.manutencao_cada_dias)
  const abas: [string, string][] = [
    ['dados', 'Dados'],
    ...(editando ? [['adicionais', 'Adicionais'] as [string, string]] : []),
    ...(temVinculos ? [['vinculados', kit ? 'Vinculado a' : `Peças${anexos.length ? ` (${anexos.length})` : ''}`] as [string, string]] : []),
    ['movimentar', 'Movimentar'],
    ...(temManutencao ? [['manutencao', estadoManutencao(e).tipo === 'vencida' ? 'Manutenção •' : 'Manutenção'] as [string, string]] : []),
    ...(temLimpeza ? [['limpeza', limpeza.dias != null && limpeza.dias <= 0 ? 'Limpeza •' : 'Limpeza'] as [string, string]] : []),
    ['reservas', 'Reservas'],
    ['documentos', docs?.length ? `Documentos (${docs.length})` : 'Documentos'],
    ['historico', 'Histórico'],
  ]
  const aba = abas.some(([k]) => k === abaEscolhida) ? abaEscolhida : 'dados'

  return (
    <>
      <button className="btn btn-sec" onClick={() => setVista({ t: 'lista' })}>← Estoque</button>
      {lido && <section className="card lido no-print" aria-label="Etiqueta lida">
        <p><strong>Etiqueta lida:</strong> {e.nome}. O que fazer?</p>
        <div className="acoes">
          {podeMexer && e.situacao === 'disponivel' && typeof e.no_uso === 'boolean' &&
            <button className="btn" onClick={() => void marcarUso(!e.no_uso)}>{e.no_uso ? 'Guardar' : 'Marcar em uso'}</button>}
          <button className="btn btn-sec" onClick={() => { setAba('movimentar'); document.getElementById('aba-mov')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>{e.situacao === 'em_uso' ? 'Devolver' : 'Emprestar'}</button>
        </div>
      </section>}
      <div className="detalhe ficha ficha-a">
        <aside className="card lado-item">
          <div className="foto-item">
            {foto
              ? <button type="button" className="ampliar" aria-label="Ampliar foto" onClick={() => setAmpliada(true)}><img className="foto" src={foto} alt={`Foto de ${e.nome}`} /></button>
              : <div className="foto foto-vazia" style={{ ['--cat' as string]: corDe(e.categoria) }} aria-hidden="true"><Icone nome={iconeDe(e.categoria, e.tipo)} /></div>}
            {ampliada && foto && <dialog className="foto-ampliada" aria-label={`Foto de ${e.nome}`} ref={d => { if (d && !d.open) d.showModal?.() }} onClose={() => setAmpliada(false)} onClick={() => setAmpliada(false)}>
              <button type="button" className="btn btn-sec" aria-label="Fechar foto">✕</button>
              <img src={foto} alt={`Foto de ${e.nome}`} onClick={ev => ev.stopPropagation()} />
            </dialog>}
            {podeMexer && <label htmlFor="foto-item" className="trocar-foto">{e.foto_path ? 'Trocar foto' : 'Adicionar foto'}</label>}
          </div>
          <p className="muted">{e.codigo ?? (e.tipo === 'consumivel' ? 'Consumível' : 'Sem etiqueta')}</p>
          <h1>{e.nome}</h1>
          {!podeMexer && <p className="muted onde"><Icone nome="local" tamanho={15} />{[onde(e), e.categoria].filter(Boolean).join(' · ')}</p>}
          <p className="selos"><SeloSituacao e={e} />{e.conservacao !== 'nao_informado' && <span className="selo selo-neutro">{CONSERVACAO[e.conservacao]}</span>}<SeloGarantia e={e} /><SeloManutencao e={e} />{e.emprestavel && <span className="selo selo-info">Emprestável</span>}
            {e.tipo === 'consumivel' && <span className="selo selo-neutro">{e.quantidade} em estoque{e.quantidade_minima != null ? ` (mín. ${e.quantidade_minima})` : ''}</span>}</p>
          {emprestimo && (
            <p className={emAtraso(emprestimo.devolucao_prevista) ? 'erro' : 'com-quem'}>
              Com {quemTem ?? 'alguém'}{emprestimo.local_destino ? ` em ${emprestimo.local_destino}` : ''} desde {new Date(emprestimo.retirado_em).toLocaleDateString('pt-BR')}
              {emprestimo.devolucao_prevista && ` · devolução prevista ${dataBR(emprestimo.devolucao_prevista.slice(0, 10))}${emAtraso(emprestimo.devolucao_prevista) ? ' (em atraso)' : ''}`}
            </p>
          )}
          {podeMexer && e.situacao === 'disponivel' && typeof e.no_uso === 'boolean' && (
            <div className="uso" role="group" aria-label="Guardado ou em uso">
              <button aria-pressed={!e.no_uso} onClick={() => void marcarUso(false)}>Guardado</button>
              <button aria-pressed={e.no_uso} onClick={() => void marcarUso(true)}>Em uso</button>
            </div>
          )}
          {podeMexer && e.tipo === 'patrimonio' && !e.anexado_a && <button className="btn btn-sec" onClick={() => setVista({ t: 'form', anexarA: e.id })}>+ Adicionar peça</button>}
          {podeMexer && ctx.ehAdmin && <button className="btn btn-sec perigo" onClick={excluir}>Excluir</button>}
        </aside>

        <div className="card painel-item">
          <div className="abas-item" role="tablist" aria-label="Partes do item">
            {abas.map(([k, r]) => <button key={k} type="button" role="tab" id={k === 'movimentar' ? 'aba-mov' : undefined} aria-selected={aba === k} onClick={() => setAba(k)}>{r}</button>)}
          </div>

          {/* A chave muda quando o item muda por outro lado (retirada, limpeza…): os campos se renovam. */}
          {/* Fica montado mesmo escondido: o botão de foto usa o campo de dentro dele. */}
          {podeMexer && <div className="edicao-item" hidden={!editando} onChange={() => { if (!editando) setEditandoEm(chave) }}>
            {editando && (aba === 'dados' || aba === 'adicionais') && <button type="button" className="link" onClick={() => { marcarDigitado(false); setRev(v => v + 1); setEditandoEm(''); setAba('dados') }}>‹ Sair da edição</button>}
            <Formulario key={JSON.stringify([chave, rev])} ctx={ctx} vista={{ t: 'form', id: e.id }} setVista={setVista} embutido aba={aba} irAba={setAba} aoDescartar={() => { setRev(v => v + 1); setEditandoEm(''); setAba('dados') }} />
          </div>}
          {!editando && <div className="painel-aba ver-item" hidden={aba !== 'dados'}>
          {podeMexer && <button type="button" className="btn editar-item" onClick={() => setEditandoEm(chave)}>Editar</button>}
          <div className="numeros">
            <div><small>{e.tipo === 'consumivel' ? 'Por unidade' : 'Valor'}</small><b className="valor">{moeda(e.valor_centavos)}</b></div>
            <div><small>Cadastrado</small><b>{e.criado_em ? new Date(e.criado_em).toLocaleDateString('pt-BR') : '—'}</b></div>
            {(e.manutencao_cada_dias || e.garantia_ate) && <div><small>{e.manutencao_cada_dias ? 'Manutenção' : 'Garantia'}</small><b>{dataBR(e.manutencao_cada_dias ? estadoManutencao(e).proxima : e.garantia_ate)}</b></div>}
          </div>
        <section className="card" aria-label="Informações">
          {linhas.some(([, v]) => v !== '—') && <dl className="dados">{linhas.filter(([, v]) => v !== '—').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          {e.link && <p><a href={e.link} target="_blank" rel="noopener noreferrer">Abrir link</a></p>}
          {e.observacoes && <p>{e.observacoes}</p>}
        </section>
          </div>}
          {temVinculos && <div className="painel-aba" hidden={aba !== 'vinculados'}>
        <section className="card vinculos" aria-label="Peças e itens vinculados">
          {kit && <div className="vinculo"><button onClick={() => setVista({ t: 'detalhe', id: kit.id })}><strong>{kit.codigo ? `${kit.codigo} · ` : ''}{kit.nome}</strong><span className="muted">{onde(kit)}</span></button>
            {podeMexer && <button className="btn btn-sec" onClick={() => void desvincular(e)}>Desvincular</button>}</div>}
          {anexos.map(a => (
            <div key={a.id} className="vinculo"><button className="peca" onClick={() => setVista({ t: 'detalhe', id: a.id })}><Miniatura e={a} url={fotosPecas.get(a.foto_path ?? '')} />
              <span><strong>{a.nome}</strong><span className="muted">{[a.codigo ?? `${a.quantidade} un.`, a.valor_centavos ? moeda(a.valor_centavos) : '', onde(a)].filter(Boolean).join(' · ')}</span><SeloSituacao e={a} /></span></button>
              {podeMexer && ctx.podeItem(a) && <button className="btn btn-sec" onClick={() => void desvincular(a)}>Desvincular</button>}</div>))}
          {podeTerPecas && anexos.length === 0 && <p className="muted">Nenhuma peça ainda. Ex.: memória, SSD, fonte.</p>}
          {podeTerPecas && <button type="button" className="btn" onClick={() => setVista({ t: 'form', anexarA: e.id })}>+ Adicionar peça</button>}
          {podeMexer && soltos.length > 0 && <label>Vincular um item que já existe
            <Seletor value="" onChange={ev => { if (ev.target.value) void ligar(ev.target.value) }}>
              <option value="">Escolher…</option>
              {soltos.map(x => <option key={x.id} value={x.id}>{x.codigo ? `${x.codigo} · ` : ''}{x.nome}</option>)}
            </Seletor></label>}
        </section>
          </div>}
          <div className="painel-aba" hidden={aba !== 'movimentar'}><Movimentar ctx={ctx} e={e} aoRegistrar={() => setVersao(v => v + 1)} /></div>
          {temManutencao && <div className="painel-aba" hidden={aba !== 'manutencao'}><Manutencao ctx={ctx} e={e} podeMexer={podeMexer} aoMudar={() => setVersao(v => v + 1)} /></div>}
          {temLimpeza && <div className="painel-aba" hidden={aba !== 'limpeza'}>
        <section className={`card limpeza limpeza-${limpeza.tipo}`} aria-label="Limpeza">
          <p><strong>{limpeza.dias == null ? '—' : limpeza.dias < 0 ? `Atrasada há ${-limpeza.dias} ${limpeza.dias === -1 ? 'dia' : 'dias'}` : limpeza.dias === 0 ? 'É hoje' : `Em ${limpeza.dias} ${limpeza.dias === 1 ? 'dia' : 'dias'}`}</strong></p>
          <progress max={e.limpeza_cada_dias!} value={Math.min(e.limpeza_cada_dias!, Math.max(0, e.limpeza_cada_dias! - (limpeza.dias ?? 0)))} aria-label="Tempo até a próxima limpeza" />
          <p className="muted">A cada {e.limpeza_cada_dias} dias · última: {e.ultima_limpeza ? dataBR(e.ultima_limpeza) : 'nunca marcada'}</p>
          {podeMexer && <button className="btn btn-sec" onClick={() => void limpou()}>Marquei a limpeza</button>}
        </section>
          </div>}
          <div className="painel-aba" hidden={aba !== 'reservas'}><ReservasEquipamento ctx={ctx} e={e} /></div>
          <div className="painel-aba" hidden={aba !== 'documentos'}>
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
          </div>
          <div className="painel-aba" hidden={aba !== 'historico'}><Historico ctx={ctx} e={e} versao={versao} /></div>
        </div>
      </div>
      {ctx.ehAdmin && !podeMexer && <button className="excluir-item" onClick={excluir}>Excluir este item</button>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </>
  )
}
