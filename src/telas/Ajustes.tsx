import { useEffect, useState, useSyncExternalStore } from 'react'
import { avisosLigados, desligarPorEscolha, ligarAvisos, temAvisos, testarAviso } from '../lib/avisos'
import { cliente } from '../lib/dados'
import { lerValor, moeda } from '../lib/formato'
import { avisar } from '../lib/interacao'
import { alternarLetra, trocarTema } from '../lib/movimento'

// Acompanha o tema e a letra mesmo quando mudam pelo botão do topo.
const olharRaiz = (mudou: () => void) => {
  const o = new MutationObserver(mudou)
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema', 'data-letra'] })
  return () => o.disconnect()
}

/** Tema e tamanho da letra, mostrando o que está ligado. */
export function Aparencia() {
  const escuro = useSyncExternalStore(olharRaiz, () => document.documentElement.dataset.tema === 'escuro')
  const grande = useSyncExternalStore(olharRaiz, () => document.documentElement.dataset.letra === 'grande')
  return (
    <div className="card aparencia">
      <div role="group" aria-label="Tema"><span>Tema</span>
        <button className="chip" aria-pressed={!escuro} onClick={ev => { if (escuro) trocarTema({ x: ev.clientX, y: ev.clientY }) }}>Claro</button>
        <button className="chip" aria-pressed={escuro} onClick={ev => { if (!escuro) trocarTema({ x: ev.clientX, y: ev.clientY }) }}>Escuro</button>
      </div>
      <div role="group" aria-label="Letra"><span>Letra</span>
        <button className="chip" aria-pressed={!grande} onClick={() => { if (grande) alternarLetra() }}>Normal</button>
        <button className="chip" aria-pressed={grande} onClick={() => { if (!grande) alternarLetra() }}>Grande</button>
      </div>
    </div>
  )
}

export function AvisosCelular() {
  const [ligado, setLigado] = useState<boolean | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => { void avisosLigados().then(setLigado, () => setLigado(false)) }, [])

  async function fazer(f: () => Promise<unknown>, ok: string) {
    setOcupado(true); setErro('')
    try { await f(); avisar(ok) } catch (e) { setErro(e instanceof Error ? e.message : 'Não deu certo. Tente de novo.') }
    setLigado(await avisosLigados().catch(() => false)); setOcupado(false)
  }

  return (
    <div className="card form">
      <p className="muted">Escala (véspera e dia) para quem está escalado. Limpeza e manutenção para líder e coordenador. Às 8h, mesmo com o app fechado.</p>
      {!temAvisos() ? <p>Este navegador não recebe avisos. No celular, use o Chrome.</p> : <>
        {ligado && <p className="ok" role="status">Avisos ligados neste aparelho.</p>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {ligado ? <>
            <button className="btn" disabled={ocupado} onClick={() => void fazer(testarAviso, 'Aviso de teste enviado')}>Mandar um teste</button>
            <button className="btn btn-sec" disabled={ocupado} onClick={() => void fazer(desligarPorEscolha, 'Avisos desligados')}>Desligar</button>
          </> : <button className="btn" disabled={ocupado || ligado === null} onClick={() => void fazer(ligarAvisos, 'Avisos ligados')}>{ocupado ? 'Ligando…' : 'Ligar avisos neste aparelho'}</button>}
        </div>
      </>}
    </div>
  )
}

/** Só o pastor/coordenador geral vê. */
export function ValorPatrimonio({ limite, aoSalvar }: { limite: number; aoSalvar: () => Promise<void> }) {
  const [valor, setValor] = useState((limite / 100).toFixed(2).replace('.', ','))
  const [erro, setErro] = useState('')

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault(); setErro('')
    const v = lerValor(valor)
    if (v == null || Number.isNaN(v) || v < 100) return setErro('Informe um valor a partir de R$ 1,00.')
    const { data, error } = await cliente().from('ajustes').update({ limite_patrimonio_centavos: v }).eq('id', true).select('id')
    if (error || !data?.length) return setErro('Não foi possível salvar. O banco precisa da atualização.')
    avisar(`Patrimônio a partir de ${moeda(v)}`)
    await aoSalvar()
  }

  return (
    <form className="card form" onSubmit={e => void salvar(e)}>
      <label>A partir de qual valor é patrimônio? (R$)<input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} /></label>
      <p className="muted">Item com esse valor ou mais precisa de etiqueta e foto. Vale para todos os ministérios.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn">Salvar valor</button>
    </form>
  )
}
