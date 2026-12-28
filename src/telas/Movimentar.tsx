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
  if (e.situacao === 'em_uso') return [{ tipo: 'devolucao', rotulo: 'Devolver' }, { tipo: 'repasse', rotulo: 'Repassar' }]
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
  const [local, setLocal] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (!ctx.podeItem(e) || acoes.length === 0) return null
  const ativos = ctx.membros.filter(m => m.ativo)
  const emprestimo = ctx.emprestimos.find(x => x.equipamento_id === e.id)
  const vaiJunto = ctx.equipamentos.filter(x => x.anexado_a === e.id).map(x => x.nome)
  const locais = [...new Set(ctx.equipamentos.map(x => x.local).filter(Boolean) as string[])]
  const sai = acao?.tipo === 'retirada' || acao?.tipo === 'repasse'
  const consumivel = e.tipo === 'consumivel'

  function escolher(a: Acao) {
    setAcao(a); setErro(''); setTermo(false); setMotivo(''); setFoto(null); setEstado(''); setQtd('1'); setPrevista(''); setLocal('')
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
    if (!consumivel && (acao.tipo === 'retirada' || acao.tipo === 'repasse')) {
      if (!foto) return setErro('Tire uma foto do equipamento antes.')
      if (!membro) return setErro('Escolha a pessoa.')
    }
    setOcupado(true)
    try {
      await registrarMovimentacao({
        ministerioId: ctx.vinculo.ministerio.id, equipamentoId: e.id, tipo: acao.tipo, quantidade, motivo,
        membroId: acao.tipo === 'retirada' || acao.tipo === 'repasse' ? membro : undefined,
        localDestino: acao.tipo === 'retirada' || acao.tipo === 'repasse' ? local : undefined,
        // No repasse a data combinada de devolução continua a mesma.
        devolucaoPrevista: acao.tipo === 'retirada' && prevista ? new Date(`${prevista}T23:59:00`).toISOString()
          : acao.tipo === 'repasse' ? emprestimo?.devolucao_prevista ?? undefined : undefined,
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
          {sai && !consumivel && (
            <label className="foto-obrigatoria">{acao.tipo === 'retirada' ? 'Foto de como está antes de sair (obrigatória)' : 'Foto de como está agora (obrigatória)'}
              <input type="file" accept="image/*" capture="environment" onChange={ev => void escolherFoto(ev.target.files?.[0])} />
              {foto && <small className="ok">Foto pronta ✓</small>}
            </label>
          )}
          {sai && (
            <>
              <label>{acao.tipo === 'retirada' ? 'Quem vai levar' : 'Passar para'}
                <Seletor value={membro} onChange={ev => setMembro(ev.target.value)}>
                  <option value="">Escolha…</option>
                  {ativos.filter(m => acao.tipo === 'retirada' || m.id !== emprestimo?.membro_id).map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </Seletor>
              </label>
              {!consumivel && <label>Onde vai ficar<input maxLength={80} list="locais" placeholder="Templo, sala dos jovens…" value={local} onChange={ev => setLocal(ev.target.value)} /></label>}
              <datalist id="locais">{locais.map(l => <option key={l} value={l} />)}</datalist>
              {vaiJunto.length > 0 && <p className="muted">Vai junto: {vaiJunto.join(', ')}</p>}
            </>
          )}
          {acao.tipo === 'retirada' && (
            <>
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
