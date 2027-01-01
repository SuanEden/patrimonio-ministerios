import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { moeda } from '../lib/formato'
import { avisar } from '../lib/interacao'
import { ehRepetido, linkConversa, mensagemLista, repetidos, separarNomes, situacao, type Nome } from '../lib/lista'
import type { Evento } from '../lib/escalas'
import { EnviarGrupo } from './EnviarGrupo'

const CAMPOS = [['local', 'Local', 'Ginásio…'], ['endereco', 'Endereço', 'Rua, número, bairro'], ['saida', 'Saída da igreja', '13h40'], ['abertura', 'Abertura dos portões', '15h00'], ['retorno', 'Previsão de retorno', '22h00']] as const

/** Nomes do evento (lista de inscritos) e, no Louvor, o convidado que o líder aprova. */
export function ListaEvento({ ctx, ev, recarregar }: { ctx: Contexto; ev: Evento; recarregar: () => Promise<void> }) {
  const mid = ctx.vinculo.ministerio.id
  const louvor = /louvor|m[uú]sica/i.test(ctx.vinculo.ministerio.nome)
  const juventude = /juventude|jovens|adolescente/i.test(ctx.vinculo.ministerio.nome)
  const podeMudar = ctx.podeEscalar
  const aprova = ctx.vinculo.papel === 'admin' && !ctx.offline
  const [nomes, setNomes] = useState<Nome[] | null>(null)
  const [texto, setTexto] = useState('')
  const [convidado, setConvidado] = useState({ nome: '', instrumento: '', telefone: '' })
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const r = await cliente().from('evento_nomes').select('*').eq('evento_id', ev.id).order('criado_em')
    if (r.error) return setErro('A lista ainda não está disponível: falta rodar no Supabase a atualização da lista.')
    setNomes(Array.isArray(r.data) ? r.data as Nome[] : [])
  }, [ev.id])
  useEffect(() => { void carregar() }, [carregar])

  async function gravar(pedido: PromiseLike<{ error: unknown }>, ok?: string) {
    setErro('')
    const { error } = await pedido
    if (error) { setErro('Não foi possível salvar. Confira a internet e tente de novo.'); return false }
    if (ok) avisar(ok)
    await carregar()
    return true
  }
  const inserir = (linhas: object[], ok: string) => gravar(cliente().from('evento_nomes').insert(linhas.map(l => ({ evento_id: ev.id, ministerio_id: mid, ...l }))), ok)
  const mudar = (id: string, campos: object) => void gravar(cliente().from('evento_nomes').update(campos).eq('id', id))

  if (!nomes) return erro ? <p className="muted">{erro}</p> : null
  const lista = nomes.filter(n => n.tipo === 'lista')
  const convidados = nomes.filter(n => n.tipo === 'convidado' && !n.saiu_em)
  const s = situacao(lista, ev.vagas, ev.enviado_em)
  const presentes = [...s.dentro, ...s.espera]
  const dup = repetidos(presentes.map(n => n.nome))
  const deFora = ctx.membros.filter(m => m.ativo && !presentes.some(n => n.nome === m.nome))

  async function colar() {
    const novos = separarNomes(texto)
    if (novos.length && await inserir(novos.map(nome => ({ nome })), `${novos.length} ${novos.length === 1 ? 'nome adicionado' : 'nomes adicionados'}`)) setTexto('')
  }
  async function pedirConvidado(x: FormEvent) {
    x.preventDefault()
    const c = { tipo: 'convidado', nome: convidado.nome.trim(), instrumento: convidado.instrumento.trim() || null, telefone: convidado.telefone.trim() || null }
    if (await inserir([c], aprova ? 'Convidado na escala' : 'Enviado para o líder aprovar')) setConvidado({ nome: '', instrumento: '', telefone: '' })
  }
  async function dados(x: FormEvent<HTMLFormElement>) {
    x.preventDefault()
    const f = new FormData(x.currentTarget)
    const t = (k: string) => String(f.get(k) ?? '').trim() || null
    const valor = Number(String(f.get('valor') ?? '').replace(/\./g, '').replace(',', '.'))
    const vagas = Number(f.get('vagas'))
    setErro('')
    const { error } = await cliente().from('eventos').update({
      ...Object.fromEntries(CAMPOS.map(([k]) => [k, t(k)])), recado: t('recado'), ...(juventude ? { turma: t('turma') } : {}),
      valor_centavos: valor > 0 ? Math.round(valor * 100) : null, vagas: vagas > 0 ? Math.round(vagas) : null,
    }).eq('id', ev.id)
    if (error) return setErro('Não foi possível salvar os dados da lista.')
    avisar('Dados salvos'); await recarregar()
  }
  const enviado = () => { if (podeMudar) void cliente().from('eventos').update({ enviado_em: new Date().toISOString() }).eq('id', ev.id).then(() => recarregar()) }

  const linha = (n: Nome, i: number) => <li key={n.id}>
    <span className="numero">{i + 1}</span>
    <span className="quem">{n.nome}{s.entraram.includes(n) && <em className="selo-novo">Novo</em>}{ehRepetido(n.nome, dup) && <em className="selo-rep">Repetido?</em>}</span>
    {podeMudar && !!ev.valor_centavos && <label className="pagou"><input type="checkbox" checked={n.pago} onChange={e => mudar(n.id, { pago: e.target.checked })} />Pago</label>}
    {podeMudar && <button type="button" className="tirar-nome" aria-label={`Tirar ${n.nome}`} onClick={() => mudar(n.id, { saiu_em: new Date().toISOString() })}>✕</button>}
  </li>

  return (
    <>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {louvor && <section className="card lista-evento" aria-label="Convidados">
        <h2>Convidados</h2>
        <ul>{convidados.map(n => <li key={n.id}>
          <span className="quem">{n.nome}<small>{[n.instrumento, n.pedido_por && `pedido por ${n.pedido_por}`].filter(Boolean).join(' · ')}</small></span>
          {n.estado === 'aguardando' ? <>
            <em className="selo-rep">Aguardando</em>
            {aprova && <><button type="button" className="btn" onClick={() => mudar(n.id, { estado: 'ok' })}>Aprovar</button>
              <button type="button" className="btn btn-sec" onClick={() => mudar(n.id, { saiu_em: new Date().toISOString() })}>Recusar</button></>}
          </> : <>
            <em className="selo-novo">Convidado</em>
            {n.telefone && <><a className="btn btn-zap" href={linkConversa(n.telefone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className="btn btn-sec" href={linkConversa(n.telefone)} target="_blank" rel="noopener noreferrer" title="Abre a conversa: toque no ícone de telefone">Ligar</a></>}
            {aprova && <button type="button" className="tirar-nome" aria-label={`Tirar ${n.nome}`} onClick={() => mudar(n.id, { saiu_em: new Date().toISOString() })}>✕</button>}
          </>}
        </li>)}</ul>
        <details><summary>+ Colocar convidado</summary>
          <form className="grupo-novo" onSubmit={pedirConvidado}>
            <label>Nome<input required maxLength={80} value={convidado.nome} onChange={e => setConvidado({ ...convidado, nome: e.target.value })} /></label>
            <label>Instrumento<input maxLength={60} value={convidado.instrumento} onChange={e => setConvidado({ ...convidado, instrumento: e.target.value })} /></label>
            <label>Número (WhatsApp)<input maxLength={30} inputMode="tel" value={convidado.telefone} onChange={e => setConvidado({ ...convidado, telefone: e.target.value })} /></label>
            <button className="btn">{aprova ? 'Colocar na escala' : 'Enviar para o líder'}</button>
          </form>
        </details>
      </section>}

      <details className="card lista-evento" open={lista.length > 0}>
        <summary>Lista de nomes{presentes.length > 0 ? ` · ${s.dentro.length}${ev.vagas ? ` de ${ev.vagas}` : ''}` : ''}</summary>
        {ev.enviado_em && (s.entraram.length > 0 || s.sairam.length > 0) && <p className="mudou" role="status">Desde o último envio: <b>{s.entraram.length} {s.entraram.length === 1 ? 'entrou' : 'entraram'}</b>, <b>{s.sairam.length} {s.sairam.length === 1 ? 'saiu' : 'saíram'}</b>{s.sairam.length > 0 && ` (${s.sairam.map(n => n.nome).join(', ')})`}</p>}
        <ul>{s.dentro.map(linha)}</ul>
        {s.espera.length > 0 && <><h3>Lista de espera</h3><ul>{s.espera.map(linha)}</ul></>}
        {podeMudar && !!ev.valor_centavos && presentes.length > 0 && <p className="muted">Recebido: <b>{moeda(presentes.filter(n => n.pago).length * ev.valor_centavos)}</b> de {moeda(s.dentro.length * ev.valor_centavos)}</p>}
        {podeMudar && <>
          <label>Colar nomes (um por linha)<textarea rows={3} value={texto} onChange={e => setTexto(e.target.value)} /></label>
          <button type="button" className="btn" disabled={!separarNomes(texto).length} onClick={() => void colar()}>Adicionar todos</button>
          {deFora.length > 0 && <details><summary>Marcar pessoas do ministério</summary>
            <div className="marcar-membros">{deFora.map(m => <button type="button" key={m.id} className="chip" onClick={() => void inserir([{ nome: m.nome }], `${m.nome} na lista`)}>+ {m.nome}</button>)}</div>
          </details>}
          <details><summary>Dados do evento na mensagem</summary>
            <form key={ev.id} className="grupo-novo" onSubmit={dados}>
              {CAMPOS.map(([k, r, dica]) => <label key={k}>{r}<input name={k} placeholder={dica} defaultValue={ev[k] ?? ''} /></label>)}
              <label>Valor (deixe vazio se não tiver)<input name="valor" inputMode="decimal" defaultValue={ev.valor_centavos ? (ev.valor_centavos / 100).toFixed(2).replace('.', ',') : ''} /></label>
              <label>Vagas (deixe vazio se não tiver limite)<input name="vagas" inputMode="numeric" defaultValue={ev.vagas ?? ''} /></label>
              {juventude && <label>Para quem<select name="turma" defaultValue={ev.turma ?? ''}><option value="">—</option><option>Jovens</option><option>Adolescentes</option><option>Todos</option></select></label>}
              <label>Observação<input name="recado" maxLength={500} defaultValue={ev.recado ?? ''} /></label>
              <button className="btn btn-sec">Salvar dados</button>
            </form>
          </details>
        </>}
      </details>

      {presentes.length > 0 && <EnviarGrupo ministerioId={mid} texto={mensagemLista(ev, lista)} podeMudar={podeMudar} enviado={enviado} />}
    </>
  )
}
