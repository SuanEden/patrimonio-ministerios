import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { registrarMovimentacao } from '../lib/dados'
import { CONSERVACAO } from '../lib/formato'
import { comprimirFoto } from '../lib/imagem'
import type { Conservacao, Equipamento, TipoMovimentacao } from '../lib/tipos'
import { Seletor } from './Seletor'
import { comemorar } from '../lib/efeitos'
import { avisar } from '../lib/interacao'
import { CampoData } from './Data'

interface Acao { tipo: TipoMovimentacao; rotulo: string }

export function acoesDisponiveis(e: Equipamento): Acao[] {
  if (e.tipo === 'consumivel') return [
    { tipo: 'entrada', rotulo: 'Dar entrada' }, { tipo: 'saida', rotulo: 'Dar saída' }, { tipo: 'baixa', rotulo: 'Descartar' },
  ]
  if (e.situacao === 'disponivel') return [
    { tipo: 'retirada', rotulo: 'Retirar' }, { tipo: 'manutencao', rotulo: 'Enviar p/ manutenção' }, { tipo: 'baixa', rotulo: 'Dar baixa' },
  ]
  if (e.situacao === 'em_uso') return [{ tipo: 'devolucao', rotulo: 'Devolver' }]
  if (e.situacao === 'manutencao') return [{ tipo: 'retorno_manutencao', rotulo: 'Voltou da manutenção' }, { tipo: 'baixa', rotulo: 'Dar baixa' }]
  return []
}

/** Data local daqui a n dias, no formato do campo. */
const daqui = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA')

const MENSAGENS_DO_BANCO = /^(O equipamento|É preciso|Quantidade|Item|Entrada|Manutenção)/

export function Movimentar({ ctx, e, aoRegistrar }: { ctx: Contexto; e: Equipamento; aoRegistrar: () => void }) {
  const acoes = acoesDisponiveis(e)
  const [acao, setAcao] = useState<Acao | null>(null)
  const [membro, setMembro] = useState(ctx.vinculo.membroId)
  const [prevista, setPrevista] = useState('')
  const [termo, setTermo] = useState(false)
  const [qtd, setQtd] = useState('1')
  const [motivo, setMotivo] = useState('')
  const [estado, setEstado] = useState<Conservacao | ''>('')
  const [foto, setFoto] = useState<Blob | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (!ctx.podeEditar || acoes.length === 0) return null
  const ativos = ctx.membros.filter(m => m.ativo)
  const consumivel = e.tipo === 'consumivel'

  function escolher(a: Acao) {
    setAcao(a); setErro(''); setTermo(false); setMotivo(''); setFoto(null); setEstado(''); setQtd('1'); setPrevista('')
  }

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return setFoto(null)
    try { setFoto(await comprimirFoto(arquivo)) } catch (x) { setErro((x as Error).message) }
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (!acao) return
    setErro('')
    const quantidade = consumivel ? Number(qtd) : 1
    if (!Number.isInteger(quantidade) || quantidade < 1) return setErro('Informe uma quantidade válida.')
    if (acao.tipo === 'retirada' && !consumivel && !termo) return setErro('É preciso aceitar o termo de responsabilidade para retirar.')
    setOcupado(true)
    try {
      await registrarMovimentacao({
        ministerioId: ctx.vinculo.ministerio.id, equipamentoId: e.id, tipo: acao.tipo, quantidade, motivo,
        membroId: acao.tipo === 'retirada' ? membro : undefined,
        devolucaoPrevista: acao.tipo === 'retirada' && prevista ? new Date(`${prevista}T23:59:00`).toISOString() : undefined,
        termoAceito: termo, conservacaoApos: estado || undefined, foto: foto ?? undefined,
      })
      await ctx.recarregar()
      setAcao(null)
      avisar('Registrado')
      comemorar()
      aoRegistrar()
    } catch (x) {
      const m = (x as Error).message
      setErro(MENSAGENS_DO_BANCO.test(m) || m.startsWith('Não foi possível enviar') ? m : 'Não foi possível registrar. Tente de novo.')
    }
    setOcupado(false)
  }

  const comEstado = !consumivel && (acao?.tipo === 'devolucao' || acao?.tipo === 'retorno_manutencao')
  const comFoto = !consumivel && !!acao && ['devolucao', 'manutencao', 'retorno_manutencao'].includes(acao.tipo)
  return (
    <section className="card" aria-labelledby="h-mov">
      <h2 id="h-mov">Movimentar</h2>
      <div className="acoes">
        {acoes.map(a => <button key={a.tipo} className={a.tipo === 'devolucao' ? 'btn' : 'btn btn-sec'} aria-pressed={acao?.tipo === a.tipo} onClick={() => escolher(a)}>{a.rotulo}</button>)}
      </div>
      {acao && (
        <form className="form-grande" onSubmit={enviar}>
          <h3>{acao.rotulo}</h3>
          {consumivel && <label>Quantidade<input inputMode="numeric" required value={qtd} onChange={ev => setQtd(ev.target.value)} /></label>}
          {acao.tipo === 'retirada' && (
            <>
              <label>Quem está retirando
                <Seletor value={membro} onChange={ev => setMembro(ev.target.value)}>
                  {ativos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </Seletor>
              </label>
              <label>Devolução prevista (opcional)<CampoData value={prevista} onChange={ev => setPrevista(ev.target.value)} /></label>
              <div className="chips" role="group" aria-label="Atalhos de data">
                {([['Hoje', 0], ['Amanhã', 1], ['Em 1 semana', 7]] as const).map(([r, n]) => (
                  <button type="button" key={r} className="chip" aria-pressed={prevista === daqui(n)} onClick={() => setPrevista(daqui(n))}>{r}</button>
                ))}
              </div>
              {!consumivel && (
                <label className="marcar">
                  <input type="checkbox" checked={termo} onChange={ev => setTermo(ev.target.checked)} />
                  <span>Declaro que me responsabilizo por este equipamento e que o devolverei no estado em que o recebi.</span>
                </label>
              )}
            </>
          )}
          {comEstado && (
            <label>Estado do equipamento agora
              <Seletor value={estado} onChange={ev => setEstado(ev.target.value as Conservacao | '')}>
                <option value="">Sem mudança ({CONSERVACAO[e.conservacao]})</option>
                {Object.entries(CONSERVACAO).filter(([k]) => k !== 'nao_informado').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>
            </label>
          )}
          {comFoto && (
            <label>Foto (opcional, útil para registrar dano)
              <input type="file" accept="image/*" onChange={ev => void escolherFoto(ev.target.files?.[0])} />
            </label>
          )}
          <label>Observação (opcional)<input maxLength={200} value={motivo} onChange={ev => setMotivo(ev.target.value)} /></label>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="acoes">
            <button className="btn" disabled={ocupado} aria-busy={ocupado}>{ocupado ? 'Registrando…' : 'Confirmar'}</button>
            <button type="button" className="btn btn-sec" disabled={ocupado} onClick={() => setAcao(null)}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  )
}
