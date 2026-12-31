import { useLocais } from '../lib/locais'
import { useState, type FormEvent, useEffect, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { CATEGORIAS } from '../lib/completar'
import type { Contexto, Vista } from '../lib/contexto'
import { caminhoFoto, cliente, enviarDocumento, enviarFoto, validarDocumento } from '../lib/dados'
import { exigePatrimonio, sugerirNomes } from '../lib/equipamentos'
import { moeda, centavosParaTexto, CONSERVACAO, lerValor } from '../lib/formato'
import { comprimirFoto } from '../lib/imagem'
import type { Conservacao, Equipamento } from '../lib/tipos'
import { Seletor } from './Seletor'
import { marcarDigitado } from '../lib/guarda'
import { avisar } from '../lib/interacao'
import { CampoData } from './Data'
import { Vincular } from './Vincular'
import { Recolher } from './Recolher'
import { Prazos } from './Prazos'

type Campos = {
  tipo: 'patrimonio' | 'consumivel'; codigo: string; nome: string; categoria: string; marca: string; modelo: string
  numero_serie: string; conservacao: Conservacao; local: string; ponto: string; anexado_a: string; quantidade: string
  quantidade_minima: string; valor: string; link: string; observacoes: string; data_compra: string; garantia_ate: string
  manutencao_cada_dias: string; ultima_manutencao: string; emprestavel: boolean
  origem: '' | 'comprado' | 'doado'; doador: string; limpeza_cada_dias: string; ultima_limpeza: string
}

function iniciais(e: Equipamento | undefined, codigo: string, anexarA: string): Campos {
  return {
    tipo: e?.tipo ?? 'patrimonio', codigo: e?.codigo ?? codigo, nome: e?.nome ?? '', categoria: e?.categoria ?? '',
    marca: e?.marca ?? '', modelo: e?.modelo ?? '', numero_serie: e?.numero_serie ?? '', conservacao: e?.conservacao ?? 'nao_informado',
    local: e?.local ?? '', ponto: e?.ponto ?? '', anexado_a: e?.anexado_a ?? anexarA, quantidade: String(e?.quantidade ?? 1),
    quantidade_minima: e?.quantidade_minima == null ? '' : String(e.quantidade_minima), valor: centavosParaTexto(e?.valor_centavos ?? null),
    link: e?.link ?? '', observacoes: e?.observacoes ?? '', data_compra: e?.data_compra ?? '', garantia_ate: e?.garantia_ate ?? '',
    manutencao_cada_dias: e?.manutencao_cada_dias == null ? '' : String(e.manutencao_cada_dias), ultima_manutencao: e?.ultima_manutencao ?? '', emprestavel: e?.emprestavel ?? false,
    origem: e?.origem ?? '', doador: e?.doador ?? '', limpeza_cada_dias: e?.limpeza_cada_dias == null ? '' : String(e.limpeza_cada_dias), ultima_limpeza: e?.ultima_limpeza ?? '',
  }
}

function Sugestoes({ opcoes, atual, escolher }: { opcoes: string[]; atual: string; escolher: (v: string) => void }) {
  return <span className="sugestoes">{opcoes.map(o => <button type="button" key={o} className="chip" aria-pressed={atual === o} onClick={ev => { ev.preventDefault(); escolher(o) }}>{o}</button>)}</span>
}

/** No cadastro, cada seção abre e fecha; na ficha do item, é o conteúdo de uma aba. */
function Secao({ aba, ativa, titulo, icone, aberto, children }: { aba: string; ativa?: string; titulo: string; icone: 'etiquetas' | 'documento'; aberto?: boolean; children: ReactNode }) {
  if (ativa !== undefined) return <div className={`aba aba-${aba}`} data-aba={aba} hidden={ativa !== aba}>{children}</div>
  return <Recolher titulo={titulo} icone={icone} aberto={aberto}><div className="aba">{children}</div></Recolher>
}

const vazio = (t: string) => (t.trim() === '' ? null : t.trim())

export function Formulario({ ctx, vista, setVista, embutido, aoDescartar, aba, irAba }: {
  ctx: Contexto; vista: Extract<Vista, { t: 'form' }>; setVista: (v: Vista) => void
  embutido?: boolean; aoDescartar?: () => void   // dentro da ficha do item: sem título, salvar só quando algo muda
  aba?: string; irAba?: (a: string) => void       // aba escolhida na ficha
}) {
  const { locais } = useLocais(ctx.vinculo.ministerio.id)
  const editando = vista.id ? ctx.equipamentos.find(e => e.id === vista.id) : undefined
  const compra = vista.compra
  const [c, setC] = useState<Campos>(() => {
    const base = iniciais(editando, vista.codigo ?? '', vista.anexarA ?? '')
    return compra ? { ...base, nome: compra.nome, valor: centavosParaTexto(compra.valor_centavos), quantidade: String(compra.quantidade), tipo: compra.quantidade > 1 ? 'consumivel' : 'patrimonio', data_compra: new Date().toLocaleDateString('en-CA') } : base
  })
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [erro, setErro] = useState('')
  const [termoDoacao, setTermoDoacao] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [mudou, setMudou] = useState(false)
  const set = <K extends keyof Campos>(k: K, v: Campos[K]) => { marcarDigitado(true); setMudou(true); setC(x => ({ ...x, [k]: v })) }
  useEffect(() => () => marcarDigitado(false), [])
  // Item novo a partir do limite é patrimônio. Quem já existe não é bloqueado, só aparece como pendente.
  const obrigatorio = !vista.id && exigePatrimonio(lerValor(c.valor), ctx.limite)
  const patrimonio = obrigatorio || c.tipo === 'patrimonio'
  // Item sem etiqueta: dura, mas não é patrimônio nem consumível (cabo, extensão…). No banco é um patrimônio sem código.
  const [marcadoSimples, setSimples] = useState(() => !!editando && editando.tipo === 'patrimonio' && !editando.codigo && !exigePatrimonio(editando.valor_centavos, ctx.limite))
  const simples = marcadoSimples && patrimonio && !obrigatorio
  const jaDentro = editando ? ctx.equipamentos.filter(e => e.anexado_a === editando.id).map(e => e.id) : []
  const [vinculados, setVinculados] = useState<Set<string>>(() => new Set(jaDentro))
  const temAnexos = vinculados.size > 0
  // Só dá para vincular item solto: sem "dono" e sem outros dentro dele.
  const soltos = ctx.equipamentos.filter(e => e.id !== editando?.id && (vinculados.has(e.id) || jaDentro.includes(e.id)
    || (!e.anexado_a && e.situacao !== 'baixado' && ctx.podeItem(e) && !ctx.equipamentos.some(y => y.anexado_a === e.id))))
  const principais = ctx.equipamentos.filter(e => !e.anexado_a && e.id !== editando?.id)

  // Item novo já vem com a próxima etiqueta (a consulta não reserva número). Não conta como "digitado".
  const semEtiqueta = !vista.id && !vista.codigo && ctx.algumEquip
  useEffect(() => {
    if (!semEtiqueta) return
    let vivo = true
    void Promise.resolve(cliente().rpc('proxima_etiqueta', { m: ctx.vinculo.ministerio.id }))
      .then(({ data }) => { if (vivo && data) setC(x => (x.codigo ? x : { ...x, codigo: data as string })) })
      .catch(() => undefined)
    return () => { vivo = false }
  }, [semEtiqueta, ctx.vinculo.ministerio.id])
  const outro = useRef(false)
  const usados = (k: 'categoria' | 'local', extras: string[]) => [...new Set([...ctx.equipamentos.map(e => e[k]).filter(Boolean) as string[], ...extras])].slice(0, 6)

  if (vista.id && !editando) return <div className="card"><p>Equipamento não encontrado.</p></div>
  if (editando ? !ctx.podeItem(editando) : !ctx.algumEquip) return <div className="card"><p>Você não tem permissão para mudar este item.</p></div>

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return
    setErro('')
    try {
      const blob = await comprimirFoto(arquivo)
      if (foto) URL.revokeObjectURL(foto.url)
      setFoto({ blob, url: URL.createObjectURL(blob) })
      marcarDigitado(true); setMudou(true)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const valor = lerValor(c.valor)
    if (Number.isNaN(valor)) return setErro('Valor inválido. Use o formato 1.234,56.')
    const qtd = patrimonio ? 1 : Number(c.quantidade)
    if (!Number.isInteger(qtd) || qtd < 0) return setErro('Quantidade inválida.')
    const min = c.quantidade_minima.trim() === '' ? null : Number(c.quantidade_minima)
    if (min !== null && (!Number.isInteger(min) || min < 0)) return setErro('Quantidade mínima inválida.')
    if (c.garantia_ate && c.data_compra && c.garantia_ate < c.data_compra) return setErro('A garantia não pode terminar antes da data da compra.')
    if (obrigatorio && !c.codigo.trim()) return setErro(`A partir de ${moeda(ctx.limite)} o item precisa de etiqueta.`)
    if (obrigatorio && !foto) return setErro(`A partir de ${moeda(ctx.limite)} o item precisa de foto.`)
    const limpeza = c.limpeza_cada_dias.trim() === '' ? null : Number(c.limpeza_cada_dias)
    if (limpeza !== null && (!Number.isInteger(limpeza) || limpeza < 1 || limpeza > 3650)) return setErro('Intervalo de limpeza inválido (1 a 3650 dias).')
    const rev = c.manutencao_cada_dias.trim() === '' ? null : Number(c.manutencao_cada_dias)
    if (rev !== null && (!Number.isInteger(rev) || rev < 1 || rev > 3650)) return setErro('Intervalo de manutenção inválido (1 a 3650 dias).')
    if (c.link && !/^https?:\/\/\S+$/i.test(c.link)) return setErro('O link precisa começar com http:// ou https://.')

    if (!ctx.podeItem({ categoria: vazio(c.categoria), anexado_a: c.anexado_a || null })) return setErro('Sua permissão não vale para essa categoria. Escolha uma categoria liberada para você.')
    const id = editando?.id ?? crypto.randomUUID()
    const m = ctx.vinculo.ministerio
    const linha = {
      tipo: patrimonio ? 'patrimonio' as const : 'consumivel' as const, codigo: patrimonio && !simples ? vazio(c.codigo.toUpperCase()) : null, nome: c.nome.trim(), categoria: vazio(c.categoria),
      marca: vazio(c.marca), modelo: vazio(c.modelo), numero_serie: vazio(c.numero_serie), conservacao: c.conservacao,
      ...(c.ponto.trim() || editando?.ponto ? { ponto: vazio(c.ponto) } : {}),
      local: vazio(c.local), anexado_a: c.anexado_a || null, quantidade: qtd, quantidade_minima: patrimonio ? null : min,
      valor_centavos: valor, link: vazio(c.link), observacoes: vazio(c.observacoes),
      data_compra: c.data_compra || null, garantia_ate: c.garantia_ate || null,
      manutencao_cada_dias: patrimonio ? rev : null, ultima_manutencao: patrimonio ? c.ultima_manutencao || null : null,
      emprestavel: patrimonio && !c.anexado_a ? c.emprestavel : false,
      origem: c.origem || null, doador: c.origem === 'doado' ? vazio(c.doador) : null,
      limpeza_cada_dias: patrimonio ? limpeza : null, ultima_limpeza: patrimonio ? c.ultima_limpeza || null : null,
    }
    setSalvando(true)
    const db = cliente()
    let fotoPath: string | null = null
    try {
      if (foto) fotoPath = await enviarFoto(m.id, id, foto.blob)
    } catch {
      setSalvando(false)
      return setErro('Não foi possível enviar a foto. Tente de novo ou salve sem foto.')
    }
    const dados = fotoPath ? { ...linha, foto_path: fotoPath } : linha
    const { error } = editando
      ? await db.from('equipamentos').update(dados).eq('id', id)
      : await db.from('equipamentos').insert({ ...dados, id, ministerio_id: m.id })
    if (error) {
      if (fotoPath && !editando) await db.storage.from('fotos').remove([caminhoFoto(m.id, id)])
      setSalvando(false)
      const t = error.message
      return setErro(
        t.includes('equipamentos_ministerio_id_codigo_key') ? 'Essa etiqueta já está em uso.'
          : t.includes('sigla') ? `A etiqueta precisa começar com ${m.sigla}-.`
          : t.includes('um nível') || t.includes('já tem itens anexados') ? t
          : t.includes('equipamentos_codigo_check') ? 'Etiqueta inválida. Use o formato MID-0001.'
          : 'Não foi possível salvar. Confira os campos e tente de novo.')
    }
    let termoFalhou = false
    if (c.origem === 'doado' && termoDoacao) {
      try { await enviarDocumento(m.id, id, termoDoacao, 'termo_doacao') } catch { termoFalhou = true }
    }
    if (embutido && linha.local !== (editando?.local ?? null) && jaDentro.length)
      await db.from('equipamentos').update({ local: linha.local, ponto: null }).in('id', jaDentro)
    // Liga (ou solta) os itens escolhidos no passo "Itens vinculados".
    let vinculoFalhou = false
    if (patrimonio && !c.anexado_a) {
      const novos = [...vinculados].filter(x => !jaDentro.includes(x))
      const soltar = jaDentro.filter(x => !vinculados.has(x))
      if (novos.length) vinculoFalhou = !!(await db.from('equipamentos').update({ anexado_a: id, emprestavel: false }).in('id', novos)).error
      if (soltar.length) vinculoFalhou = !!(await db.from('equipamentos').update({ anexado_a: null }).in('id', soltar)).error || vinculoFalhou
    }
    // Veio de um orçamento: marca lá que este item já está no estoque.
    const ligou = compra && !editando ? await db.from('orcamento_itens').update({ equipamento_id: id }).eq('id', compra.item) : null
    await ctx.recarregar()
    setSalvando(false)
    if (ligou?.error) avisar('Item salvo, mas não consegui marcar no orçamento.')
    else if (vinculoFalhou) avisar('Item salvo, mas não consegui vincular os outros. Tente na tela do item.')
    else avisar(termoFalhou ? 'Item salvo. O termo não foi enviado: anexe em Documentos.' : 'Salvo')
    setTermoDoacao(null)
    setVinculados(new Set())
    marcarDigitado(false); setMudou(false)
    if (!outro.current) return setVista({ t: 'detalhe', id })
    // Próximo item: mantém tipo, categoria e local.
    const { data } = await cliente().rpc('proxima_etiqueta', { m: m.id })
    setC(x => ({ ...iniciais(undefined, (data as string | null) ?? '', ''), tipo: x.tipo, categoria: x.categoria, local: x.local }))
    if (foto) URL.revokeObjectURL(foto.url)
    setFoto(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    document.querySelector<HTMLInputElement>('[data-nome]')?.focus()
  }

  const tipos = [['patrimonio', 'Patrimônio', 'Um objeto que dura. Ganha etiqueta. Ex.: câmera, projetor, caixa de som.'],
    ['consumivel', 'Consumível', 'Acaba com o uso e é contado. Ex.: pilha, fita, álcool.']] as const
  const tipoAtual = simples ? '' : patrimonio ? 'patrimonio' : 'consumivel'
  // Item emprestado, em manutenção, baixado ou com outros vinculados não muda de tipo.
  const tipoPreso = !editando ? '' : editando.situacao !== 'disponivel' ? 'Para mudar o tipo, o item precisa estar disponível (não emprestado, em manutenção ou baixado).'
    : jaDentro.length ? 'Para virar consumível, primeiro solte os itens vinculados a este.' : ''
  function escolherTipo(k: Campos['tipo']) {
    set('tipo', k)
    setSimples(false)
    if ((editando || vista.id) && k === 'patrimonio' && !c.codigo && ctx.algumEquip)
      void Promise.resolve(cliente().rpc('proxima_etiqueta', { m: ctx.vinculo.ministerio.id }))
        .then(({ data }) => { if (data) setC(x => (x.codigo ? x : { ...x, codigo: data as string })) })
        .catch(() => undefined)
  }

  return (
    <form className="form-grande passos abas-form" onSubmit={salvar} onInvalidCapture={ev => {
      const alvo = ev.target as HTMLElement, d = alvo.closest('details'), a = alvo.closest<HTMLElement>('[data-aba]')?.dataset.aba
      if (d) d.open = true
      if (a) flushSync(() => irAba?.(a))   // o aviso do navegador precisa do campo visível
    }}>
      {!embutido && <h1>{editando ? 'Editar equipamento' : 'Novo equipamento'}</h1>}
      {compra && <p className="aviso-regra" role="status"><strong>Vindo do orçamento:</strong> {compra.quantidade}× {compra.nome}. Confira os dados e salve.{compra.quantidade > 1 && patrimonio ? ' Cada patrimônio tem a sua etiqueta: cadastre um por vez.' : ''}</p>}

      <Secao aba="dados" ativa={embutido ? aba : undefined} titulo="Dados principais" icone="etiquetas" aberto>
        <div className="tipos" role="group" aria-label="Tipo">
          {tipos.map(([k, r, d]) => <button type="button" key={k} aria-pressed={tipoAtual === k} disabled={(!!tipoPreso || obrigatorio) && tipoAtual !== k} onClick={() => { if (tipoAtual !== k) escolherTipo(k) }}>
            <strong>{r}</strong><small>{d}</small></button>)}
        </div>
        {!obrigatorio && !tipoPreso && (simples
          ? <p className="aviso-regra" role="status"><strong>Sem etiqueta.</strong> Nem patrimônio nem consumível. Para voltar, toque em uma das opções acima.{editando?.codigo ? ` Ao salvar, a etiqueta ${editando.codigo} deixa de valer.` : ''}</p>
          : <button type="button" className="link sem-etiqueta" onClick={() => { set('tipo', 'patrimonio'); setSimples(true) }}>Nenhum dos dois? Cadastrar sem etiqueta</button>)}
        {tipoPreso && <p className="muted">{tipoPreso}</p>}
        {editando && editando.tipo === 'patrimonio' && !patrimonio && <p className="aviso-regra" role="status"><strong>Ao salvar:</strong> {editando.codigo ? `a etiqueta ${editando.codigo} deixa de valer e ` : ''}os dados de manutenção e limpeza são apagados.</p>}
        {editando && editando.tipo === 'consumivel' && patrimonio && <p className="aviso-regra" role="status"><strong>Ao salvar:</strong> vira 1 unidade com etiqueta própria.{editando.quantidade > 1 ? ` Hoje são ${editando.quantidade}: cadastre as outras separadamente.` : ''}</p>}
        <label className="c-nome">Nome<input data-nome autoFocus={!vista.id} required maxLength={160} value={c.nome} onChange={e => set('nome', e.target.value)} />
          {!editando && <Sugestoes opcoes={sugerirNomes(ctx.equipamentos.map(e => e.nome), c.nome)} atual={c.nome} escolher={v => set('nome', v)} />}</label>
        <div className="grade">
          {locais ? (
            <label className="c-local">Local
              <Seletor aria-label="Local" value={c.local} onChange={e => set('local', e.target.value)}>
                <option value="">Sem local</option>
                {[...new Set([...locais.map(l => l.nome), ...(c.local ? [c.local] : [])])].map(n => <option key={n} value={n}>{n}</option>)}
              </Seletor>
              <small className="muted">Para mudar a lista: Estoque → Locais.</small>
            </label>
          ) : (
            <label className="c-local">Local<input maxLength={80} value={c.local} placeholder="Sala de mídia, Altar…" onChange={e => set('local', e.target.value)} />
              <Sugestoes opcoes={usados('local', [])} atual={c.local} escolher={v => set('local', v)} /></label>
          )}
          <label className="c-ponto">Lugar exato (opcional)<input maxLength={80} value={c.ponto} placeholder="Armário A, prateleira 2…" onChange={e => set('ponto', e.target.value)} /></label>
          <label className="c-valor">Valor (R$){!patrimonio && ' por unidade'}<input inputMode="decimal" value={c.valor} placeholder="0,00" onChange={e => set('valor', e.target.value)} /></label>
        <label className="c-estado">Estado de conservação
          <Seletor value={c.conservacao} onChange={e => set('conservacao', e.target.value as Conservacao)}>
            {Object.entries(CONSERVACAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Seletor>
        </label>
        </div>
        <div className="grade">
          {patrimonio && !simples && (
            <label className="c-etiqueta">Etiqueta
              <input value={c.codigo} placeholder={`${ctx.vinculo.ministerio.sigla}-0001`} maxLength={11} onChange={e => set('codigo', e.target.value.toUpperCase())} />
            </label>
          )}
          {!patrimonio && (
            <>
              <label>Quantidade em estoque<input inputMode="numeric" required value={c.quantidade} onChange={e => set('quantidade', e.target.value)} /></label>
              <label>Avisar quando chegar a<input inputMode="numeric" placeholder="ex.: 2" value={c.quantidade_minima} onChange={e => set('quantidade_minima', e.target.value)} /></label>
            </>
          )}
          <label className="c-categoria">Categoria<input maxLength={60} list={embutido ? 'categorias-item' : undefined} value={c.categoria} placeholder="Áudio, Vídeo, Cabos…" onChange={e => set('categoria', e.target.value)} />
            {embutido
              ? <datalist id="categorias-item">{[...new Set([...usados('categoria', []), ...CATEGORIAS])].map(n => <option key={n} value={n} />)}</datalist>
              : <Sugestoes opcoes={usados('categoria', CATEGORIAS)} atual={c.categoria} escolher={v => set('categoria', v)} />}</label>
        </div>
        {obrigatorio && <p className="aviso-regra" role="status"><strong>A partir de {moeda(ctx.limite)} é patrimônio.</strong> Precisa de etiqueta e foto.</p>}
        <label className={embutido ? 'so-leitor' : undefined}>{obrigatorio ? 'Foto (obrigatória)' : 'Foto'}
          <input type="file" id={embutido ? 'foto-item' : undefined} accept="image/*" onChange={e => { irAba?.('dados'); void escolherFoto(e.target.files?.[0]) }} />
          <small className="muted">A foto é reduzida automaticamente. {editando?.foto_path && !foto ? 'Escolher outra substitui a atual.' : ''}</small>
        </label>
        {foto && <img className="previa-foto" src={foto.url} alt="Prévia da foto escolhida" />}
      </Secao>

      {!embutido && <Recolher titulo="Itens vinculados" icone="cabo"><div className="aba">
        {patrimonio && !c.anexado_a && <>
          <p className="muted">Marque o que anda junto com este item (cabo, controle, bolsa…). Os itens já precisam estar cadastrados.</p>
          <Vincular opcoes={soltos} marcados={vinculados} mudar={v => { marcarDigitado(true); setVinculados(v) }} />
        </>}
        {!temAnexos && <label>Este item faz parte de outro?
          <Seletor value={c.anexado_a} onChange={e => set('anexado_a', e.target.value)}>
            <option value="">Não, é um item principal</option>
            {principais.map(p => <option key={p.id} value={p.id}>{p.codigo ? `${p.codigo} · ` : ''}{p.nome}</option>)}
          </Seletor>
        </label>}
      </div></Recolher>}

      <Secao aba="adicionais" ativa={embutido ? aba : undefined} titulo="Informações adicionais" icone="documento">
        <div className="campo-origem">
          <span>Como chegou?</span>
          <div className="chips" role="group" aria-label="Como chegou">
            {([['comprado', 'Comprado'], ['doado', 'Doado']] as const).map(([k, r]) => <button type="button" key={k} className="chip" aria-pressed={c.origem === k} onClick={() => set('origem', c.origem === k ? '' : k)}>{r}</button>)}
          </div>
        </div>
        {c.origem === 'doado' && <div className="grade">
          <label>Quem doou<input maxLength={120} value={c.doador} onChange={e => set('doador', e.target.value)} /></label>
          <label>Termo de doação (PDF ou foto, até 5 MB)
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => {
              const a = e.target.files?.[0] ?? null, problema = a && validarDocumento(a)
              setErro(problema || ''); setTermoDoacao(problema ? null : a); if (a && !problema) setMudou(true)
            }} /></label>
        </div>}

      <div className="grade">
        <label>Marca<input maxLength={80} value={c.marca} onChange={e => set('marca', e.target.value)} /></label>
        <label>Modelo<input maxLength={80} value={c.modelo} onChange={e => set('modelo', e.target.value)} /></label>
        {patrimonio && <label>Número de série<input maxLength={80} value={c.numero_serie} onChange={e => set('numero_serie', e.target.value)} /></label>}
        <label>Data da compra<CampoData value={c.data_compra} onChange={e => set('data_compra', e.target.value)} /></label>
        <label>Garantia válida até<CampoData value={c.garantia_ate} onChange={e => set('garantia_ate', e.target.value)} /></label>
        {patrimonio && <label>Limpeza a cada (dias)<input inputMode="numeric" placeholder="ex.: 30" value={c.limpeza_cada_dias} onChange={e => set('limpeza_cada_dias', e.target.value)} /></label>}
        {patrimonio && <label>Última limpeza<CampoData value={c.ultima_limpeza} onChange={e => set('ultima_limpeza', e.target.value)} /></label>}
        <label>Link (loja ou manual)<input type="url" maxLength={300} value={c.link} placeholder="https://" onChange={e => set('link', e.target.value)} /></label>
      </div>
      {/* Na ficha do item, a manutenção tem aba própria. */}
      {patrimonio && !embutido && <div className="campo-manutencao">
        <span>Manutenção programada</span>
        <Prazos valor={c.manutencao_cada_dias} escolher={v => set('manutencao_cada_dias', v)} />
        {c.manutencao_cada_dias && <label>Última manutenção<CampoData value={c.ultima_manutencao} onChange={e => set('ultima_manutencao', e.target.value)} /></label>}
      </div>}
      {patrimonio && !c.anexado_a && (
        <label className="marcar"><input type="checkbox" checked={c.emprestavel} onChange={e => set('emprestavel', e.target.checked)} />
          <span>Pode ser emprestado a outros ministérios (eles veem só nome, etiqueta e categoria)</span></label>
      )}
      <label>Observações<textarea rows={3} maxLength={2000} value={c.observacoes} onChange={e => set('observacoes', e.target.value)} /></label>
        {embutido && !temAnexos && <label>Este item faz parte de outro?
          <Seletor value={c.anexado_a} onChange={e => set('anexado_a', e.target.value)}>
            <option value="">Não, é um item principal</option>
            {principais.map(p => <option key={p.id} value={p.id}>{p.codigo ? `${p.codigo} · ` : ''}{p.nome}</option>)}
          </Seletor>
        </label>}
      </Secao>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {(!embutido || mudou) && <div className="acoes fixar-acoes">
        <button className="btn" disabled={salvando || !c.nome.trim()} aria-busy={salvando} onClick={() => { outro.current = false }}>{!c.nome.trim() ? 'Falta preencher o nome' : salvando ? 'Salvando…' : embutido ? 'Salvar alterações' : 'Salvar'}</button>
        {!editando && <button className="btn btn-sec" disabled={salvando || !c.nome.trim()} onClick={() => { outro.current = true }}>Salvar e cadastrar outro</button>}
        <button type="button" className="btn btn-sec" disabled={salvando} onClick={() => { if (embutido) { marcarDigitado(false); aoDescartar?.() } else setVista(editando ? { t: 'detalhe', id: editando.id } : { t: 'lista' }) }}>{embutido ? 'Descartar' : 'Cancelar'}</button>
      </div>}
    </form>
  )
}
