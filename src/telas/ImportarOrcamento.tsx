import { useState, type ChangeEvent } from 'react'
import { cliente } from '../lib/dados'
import { moeda } from '../lib/formato'
import { lerOrcamentoCSV, type LinhaOrcamento } from '../lib/importarOrcamento'

/** Provisório (ver lib/importarOrcamento.ts). */
export function ImportarOrcamento({ ministerioId, nomes, aoImportar }: { ministerioId: string; nomes: string[]; aoImportar: (id: string) => Promise<void> }) {
  const [nome, setNome] = useState('')
  const [itens, setItens] = useState<LinhaOrcamento[]>([])
  const [erros, setErros] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)
  const total = itens.reduce((s, i) => s + i.quantidade * i.valor_unit_centavos, 0)
  const repetido = nomes.some(n => n.toLowerCase() === nome.trim().toLowerCase())

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return
    const r = lerOrcamentoCSV(await arquivo.text())
    setItens(r.itens.slice(0, 500)); setErros(r.erros)
    setNome(arquivo.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120))
  }

  async function importar() {
    setOcupado(true); setErros([])
    const c = cliente()
    const novo = await c.from('orcamentos').insert({ ministerio_id: ministerioId, nome: nome.trim() }).select('id').single()
    if (novo.error) { setOcupado(false); return setErros(['Não foi possível criar o orçamento.']) }
    const id = (novo.data as { id: string }).id
    const linhas = itens.map(({ grupo, ...i }, n) => ({ ...i, grupo, orcamento_id: id, ministerio_id: ministerioId, origem: 'compra', ordem: n + 1 }))
    let { error } = await c.from('orcamento_itens').insert(linhas)
    // Banco sem a coluna de pasta: a pasta vai junto do nome, para não se perder.
    if (error && /grupo/.test(error.message)) {
      ({ error } = await c.from('orcamento_itens').insert(linhas.map(({ grupo, ...i }) => ({ ...i, descricao: (grupo ? `${grupo} · ${i.descricao}` : i.descricao).slice(0, 160) }))))
    }
    if (error) { await c.from('orcamentos').delete().eq('id', id); setOcupado(false); return setErros(['Não foi possível importar os itens. Nada foi salvo.']) }
    setItens([]); setOcupado(false)
    await aoImportar(id)
  }

  return (
    <div className="card form-grande">
      <h2>Importar CSV</h2>
      <label>Arquivo com as colunas pasta, item, quantidade, valor, link e comprado<input type="file" accept=".csv,text/csv" onChange={e => void escolher(e)} /></label>
      {erros.map(e => <p key={e} className="erro" role="alert">{e}</p>)}
      {itens.length > 0 && <>
        <label>Nome do orçamento<input minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
        <p className="ok" role="status">{itens.length} {itens.length === 1 ? 'item' : 'itens'} · {moeda(total)}</p>
        {repetido && <p className="erro">Já existe um orçamento com esse nome. Importar cria outro.</p>}
        <div className="acoes"><button className="btn" disabled={ocupado || nome.trim().length < 2} onClick={() => void importar()}>{ocupado ? 'Importando…' : 'Importar'}</button>
          <button className="btn btn-sec" onClick={() => setItens([])}>Cancelar</button></div>
      </>}
    </div>
  )
}
