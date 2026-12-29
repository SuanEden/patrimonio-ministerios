import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { enviarComprovante } from '../lib/comprovante'
import { cliente } from '../lib/dados'
import { moeda } from '../lib/formato'
import { avisar } from '../lib/interacao'
import { subtotal, type ItemOrcamento } from '../lib/orcamento'

/**
 * Depois de comprado, o item do orçamento segue para o estoque e para o caixa.
 * Nada é feito sozinho: cada passo tem o seu botão, e o que já foi feito aparece marcado.
 */
export function LigarCompra({ ctx, i, noCaixa, aoEstocar, aoLancar }: { ctx: Contexto; i: ItemOrcamento; noCaixa: string | null | undefined; aoEstocar: () => void; aoLancar: () => Promise<void> }) {
  const [aberto, setAberto] = useState(false)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const valor = subtotal(i)

  async function lancar(ev: FormEvent) {
    ev.preventDefault()
    if (!arquivo) return setErro('Anexe a foto ou o PDF do comprovante.')
    setErro(''); setOcupado(true)
    try {
      const m = ctx.vinculo.ministerio.id
      const comprovante = await enviarComprovante(m, arquivo)
      const { data, error } = await cliente().from('caixa_lancamentos').insert({
        ministerio_id: m, tipo: 'gasto', valor_centavos: valor, descricao: `Compra: ${i.descricao}`.slice(0, 200), categoria: 'Equipamento', comprovante,
      }).select('id').single()
      if (error) throw new Error('Não foi possível lançar no caixa.')
      const marca = await cliente().from('orcamento_itens').update({ caixa_id: (data as { id: string }).id }).eq('id', i.id)
      if (marca.error) throw new Error('O gasto entrou no caixa, mas não consegui marcar o item. Não lance de novo.')
      avisar('Gasto lançado no caixa')
      setAberto(false)
      await aoLancar()
    } catch (x) {
      setErro((x as Error).message)
    }
    setOcupado(false)
  }

  return (
    <div className="ligar-compra">
      {i.equipamento_id ? <span className="feito">✓ No estoque</span>
        : ctx.algumEquip && <button type="button" className="btn btn-sec" onClick={aoEstocar}>Colocar no estoque</button>}
      {/* undefined: o banco ainda não tem a marca, então não oferece para não lançar em dobro */}
      {ctx.ehAdmin && noCaixa !== undefined && valor > 0 && (noCaixa ? <span className="feito">✓ No caixa</span>
        : <button type="button" className="btn btn-sec" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>Lançar no caixa</button>)}
      {aberto && !noCaixa && <form className="form-grande" onSubmit={lancar}>
        <p>Gasto de <strong className="valor">{moeda(valor)}</strong> · {i.descricao}</p>
        <label>Comprovante (foto ou PDF)<input type="file" accept="image/*,application/pdf" onChange={e => setArquivo(e.target.files?.[0] ?? null)} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes"><button className="btn" disabled={ocupado} aria-busy={ocupado}>{ocupado ? 'Lançando…' : 'Confirmar gasto'}</button></div>
      </form>}
    </div>
  )
}
