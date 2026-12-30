import { useMemo, useRef, useState } from 'react'
import { DESTINOS, detectar, type Destino } from '../lib/destinos'
import { ImportarSimples } from './ImportarSimples'
import type { Contexto } from '../lib/contexto'
import { converterLinha, lerCSV, mapearColunas, type CampoImport, type ItemImportado } from '../lib/csv'
import { cliente } from '../lib/dados'
import { Seletor } from './Seletor'
import { confirmar } from '../lib/interacao'
import { Icone } from '../lib/icones'

const CAMPOS: [CampoImport, string][] = [
  ['codigo', 'Etiqueta (MID-0001)'], ['nome', 'Nome'], ['categoria', 'Categoria'], ['marca', 'Marca'], ['modelo', 'Modelo'],
  ['numero_serie', 'Número de série'], ['valor', 'Valor'], ['local', 'Local'], ['conservacao', 'Estado'], ['quantidade', 'Quantidade'], ['observacoes', 'Observações'],
]

/** Planilha de itens: conferir as colunas e importar. */
function ImportarEstoque({ ctx, linhas, arquivo, fechar }: { ctx: Contexto; linhas: string[][]; arquivo: string; fechar: () => void }) {
  const [mapa, setMapa] = useState<Partial<Record<CampoImport, number>>>(() => mapearColunas(linhas[0]))
  const [feito, setFeito] = useState(false)
  const [erro, setErro] = useState('')
  const [msg, setMsg] = useState('')
  const [progresso, setProgresso] = useState<string | null>(null)
  const sigla = ctx.vinculo.ministerio.sigla

  const analise = useMemo(() => {
    const existentes = new Set(ctx.equipamentos.map(e => e.codigo).filter(Boolean))
    const vistos = new Set<string>()
    const novos: ItemImportado[] = []
    const problemas: { linha: number; motivo: string }[] = []
    const jaExistem: string[] = []
    linhas.slice(1).forEach((row, i) => {
      const r = converterLinha(row, mapa, sigla, i + 2)
      if (!r.item) return problemas.push({ linha: i + 2, motivo: r.erro! })
      const c = r.item.codigo
      if (c && existentes.has(c)) return jaExistem.push(c)
      if (c && vistos.has(c)) return problemas.push({ linha: i + 2, motivo: `Código ${c} repetido na planilha` })
      if (c) vistos.add(c)
      novos.push(r.item)
    })
    return { novos, problemas, jaExistem }
  }, [linhas, mapa, sigla, ctx.equipamentos])

  async function importar() {
    if (!analise?.novos.length) return
    if (!await confirmar(`Importar ${analise.novos.length} itens para ${ctx.vinculo.ministerio.nome}? Os códigos já existentes são ignorados.`, 'Importar')) return
    setErro(''); setMsg('')
    const db = cliente()
    let feitos = 0
    for (let i = 0; i < analise.novos.length; i += 100) {
      setProgresso(`Importando… ${feitos} de ${analise.novos.length}`)
      const lote = analise.novos.slice(i, i + 100).map(n => ({
        ministerio_id: ctx.vinculo.ministerio.id, tipo: n.tipo, codigo: n.codigo, nome: n.nome, categoria: n.categoria, marca: n.marca, modelo: n.modelo,
        numero_serie: n.numero_serie, valor_centavos: n.valor_centavos, local: n.local, conservacao: n.conservacao, quantidade: n.quantidade,
        observacoes: n.observacoes, link: n.link, legado_id: n.legadoId ? `planilha-${n.legadoId}` : `planilha-linha-${n.linha}`,
      }))
      const { error } = await db.from('equipamentos').insert(lote)
      if (error) {
        setProgresso(null)
        await ctx.recarregar()
        return setErro(`A importação parou no lote que começa na linha ${analise.novos[i].linha}: ${error.message.slice(0, 120)}. Os ${feitos} itens anteriores já foram gravados; corrija a planilha e importe de novo (códigos já gravados são ignorados).`)
      }
      feitos += lote.length
    }
    // Kits: liga cada item ao seu item principal (um nível), usando o ID da planilha antiga.
    const filhos = analise.novos.filter(n => n.principal && n.legadoId)
    if (filhos.length) {
      setProgresso('Ligando os kits…')
      const { data: gravados, error: e2 } = await db.from('equipamentos').select('id, legado_id').eq('ministerio_id', ctx.vinculo.ministerio.id).like('legado_id', 'planilha-%').limit(5000)
      if (e2) { setProgresso(null); await ctx.recarregar(); return setErro('Os itens foram importados, mas não consegui ligar os kits. Ligue-os manualmente na edição do item.') }
      const porLegado = new Map((gravados ?? []).map(g => [g.legado_id as string, g.id as string]))
      let semPai = 0
      for (const f of filhos) {
        const filho = porLegado.get(`planilha-${f.legadoId}`), pai = porLegado.get(`planilha-${f.principal}`)
        if (!filho || !pai || filho === pai) { semPai++; continue }
        const { error: e3 } = await db.from('equipamentos').update({ anexado_a: pai }).eq('id', filho)
        if (e3) semPai++
      }
      if (semPai) setMsg(`${semPai} itens ficaram sem kit (item principal não encontrado).`)
    }
    setProgresso(null)
    await ctx.recarregar()
    setFeito(true)
    setMsg(m => `${feitos} itens importados.${m ? ' ' + m : ''}`)
  }

  if (feito) return <p className="ok" role="status">{arquivo}: {msg}</p>
  return (
    <>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {msg && <p className="ok" role="status">{msg}</p>}
          <section className="card form-grande" aria-labelledby="h-map">
            <h2 id="h-map">Colunas de {arquivo}</h2>
            <div className="grade">{CAMPOS.map(([campo, rotulo]) => (
              <label key={campo}>{rotulo}
                <Seletor value={mapa[campo] ?? ''} onChange={e => setMapa(m => { const n = { ...m }; if (e.target.value === '') delete n[campo]; else n[campo] = Number(e.target.value); return n })}>
                  <option value="">— não importar —</option>
                  {linhas[0].map((h, i) => <option key={i} value={i}>{h || `Coluna ${i + 1}`}</option>)}
                </Seletor></label>))}</div>
            {mapa.nome === undefined && <p className="erro" role="alert">Escolha a coluna do nome.</p>}
          </section>
          <section className="card" aria-labelledby="h-prev">
            <h2 id="h-prev">Conferência antes de importar</h2>
            <div className="tres">
              <div className="card"><small>Itens novos</small><b>{analise.novos.length}</b></div>
              <div className="card"><small>Já existem (ignorados)</small><b>{analise.jaExistem.length}</b></div>
              <div className="card"><small>Com problema</small><b className={analise.problemas.length ? 'texto-perigo' : ''}>{analise.problemas.length}</b></div>
            </div>
            {analise.problemas.length > 0 && <ul>{analise.problemas.slice(0, 15).map(p => <li key={p.linha}>Linha {p.linha}: {p.motivo}</li>)}{analise.problemas.length > 15 && <li>… e mais {analise.problemas.length - 15}</li>}</ul>}
            <table className="tabela tabela-conferir"><thead><tr><th>Linha</th><th>Etiqueta</th><th>Nome</th><th>Tipo</th></tr></thead>
              <tbody>{analise.novos.slice(0, 8).map(n => <tr key={n.linha}><td>{n.linha}</td><td>{n.codigo ?? '—'}</td><td>{n.nome}</td><td>{n.tipo === 'consumivel' ? `Consumível ×${n.quantidade}` : 'Patrimônio'}</td></tr>)}</tbody></table>
            <div className="acoes">
              <button className="btn" disabled={!analise.novos.length || mapa.nome === undefined || progresso !== null} onClick={() => void importar()}>{progresso ?? `Importar ${analise.novos.length} itens`}</button>
              <button className="btn btn-sec" onClick={fechar}>Tirar este arquivo</button>
            </div>
          </section>
    </>
  )
}

interface Arquivo { id: number; nome: string; linhas: string[][]; destino: Destino }

export function Importar({ ctx, pastor, meuNome, aoMudar }: { ctx: Contexto; pastor: boolean; meuNome: string; aoMudar: () => Promise<void> }) {
  const [arquivos, setArquivos] = useState<Arquivo[]>([])
  const [erro, setErro] = useState('')
  const proximo = useRef(1)
  const destinos = (Object.keys(DESTINOS) as Destino[]).filter(d => (d !== 'ministerios' || pastor) && (d !== 'membros' || ctx.ehLider))

  async function escolher(lista: FileList | null) {
    if (!lista?.length) return
    const novos: Arquivo[] = [], ruins: string[] = []
    for (const f of [...lista]) {
      const l = f.size > 5 * 1024 * 1024 ? [] : lerCSV(await f.text())
      if (l.length < 2) { ruins.push(f.name); continue }
      const achado = detectar(l[0], f.name)
      novos.push({ id: proximo.current++, nome: f.name, linhas: l, destino: destinos.includes(achado) ? achado : 'estoque' })
    }
    setArquivos(a => [...a, ...novos])
    setErro(ruins.length ? `Não consegui ler: ${ruins.join(', ')}. Use .csv de até 5 MB, com os nomes das colunas na primeira linha.` : '')
  }

  const tirar = (id: number) => setArquivos(a => a.filter(x => x.id !== id))
  const trocar = (id: number, destino: Destino) => setArquivos(a => a.map(x => x.id === id ? { ...x, destino } : x))

  if (!ctx.ehAdmin) return <div className="card"><p>Somente administradores importam planilhas.</p></div>
  return (
    <>
      <h1>Importar planilhas</h1>
      <label className="soltar" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void escolher(e.dataTransfer.files) }}>
        <Icone nome="importar" tamanho={34} />
        <strong>{arquivos.length ? 'Adicionar mais planilhas' : 'Toque para escolher as planilhas'}</strong>
        <span className="muted">Pode escolher várias de uma vez (.csv, até 5 MB cada). O sistema identifica para onde vai cada uma.</span>
        <input type="file" multiple aria-label="Arquivo CSV" accept=".csv,text/csv,text/plain" onChange={e => { void escolher(e.target.files); e.target.value = '' }} />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {arquivos.length === 0 && <section className="card" aria-label="Para onde dá para importar">
        <h2>Para onde dá para importar</h2>
        <ul className="destinos">{destinos.map(d => <li key={d}><strong>{DESTINOS[d].rotulo}</strong><span className="muted">Colunas: {DESTINOS[d].colunas}</span></li>)}</ul>
        <p className="muted">No Google Planilhas: Arquivo → Fazer download → .csv.</p>
      </section>}
      {arquivos.map(a => (
        <section key={a.id} className="card arquivo" aria-label={a.nome}>
          <div className="arquivo-topo">
            <div><h2>{a.nome}</h2><span className="muted">{a.linhas.length - 1} {a.linhas.length === 2 ? 'linha' : 'linhas'}</span></div>
            <label>Vai para<Seletor aria-label={`Destino de ${a.nome}`} value={a.destino} onChange={e => trocar(a.id, e.target.value as Destino)}>
              {destinos.map(d => <option key={d} value={d}>{DESTINOS[d].rotulo}</option>)}
            </Seletor></label>
          </div>
          {a.destino === 'estoque'
            ? <ImportarEstoque ctx={ctx} linhas={a.linhas} arquivo={a.nome} fechar={() => tirar(a.id)} />
            : <ImportarSimples key={a.destino} ctx={ctx} destino={a.destino} linhas={a.linhas} meuNome={meuNome} aoMudar={aoMudar} fechar={() => tirar(a.id)} />}
        </section>
      ))}
    </>
  )
}
