import { TodosMembros } from './TodosMembros'
import { cargosQuePossoDar, type Cargo } from '../lib/cargos'
import { useEffect, useState, type FormEvent } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { PAPEL } from '../lib/formato'
import type { Membro, Papel, Vinculo } from '../lib/tipos'
import { Seletor } from './Seletor'
import { Pedidos } from './Acessos'
import { Organograma } from './Organograma'
import { VidaDoMembro } from './VidaDoMembro'
import { EditarPessoa } from './EditarPessoa'
import { CampoFuncao } from './CampoFuncao'
import { TambemEm } from './TambemEm'
import { gerarSenha } from '../lib/senha'
import { Senha } from './Senha'
import { corDe } from '../lib/cores'
import { separarFuncoes } from '../lib/funcoes'
import { avisar, confirmar, confirmarExclusao } from '../lib/interacao'

// Cargos da liderança geral.
const GERAL: Record<string, string> = { pastor: 'Pastor', coordenador: 'Coordenador geral' }

const SOBRE_CARGO: Record<string, string> = {
  pastor: 'Todos os ministérios.', coordenador: 'Coordena todos os ministérios.',
  admin: 'Tudo no ministério, inclusive membros.', editor: 'Ajuda o líder; cria só liderados.', leitor: 'Consulta e escaneia.',
}
const GRUPOS_CARGO: [string, Cargo[]][] = [['Liderança geral', ['pastor', 'coordenador']], ['Deste ministério', ['admin', 'editor', 'leitor']]]
const NOME_CURTO: Record<Cargo, string> = { pastor: 'Pastor', coordenador: 'Coordenador geral', admin: 'Líder', editor: 'Coordenador', leitor: 'Liderado' }
const DESENHO_CARGO: Record<Cargo, string> = {
  pastor: 'M12 3v18M7 8h10',
  coordenador: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
  admin: 'M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.5l-5.3 2.8 1.1-5.9-4.4-4.1 6-.8z',
  editor: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 11l2 2 3.5-4',
  leitor: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5',
}
const iniciais = (nome: string) => { const p = nome.trim().split(/\s+/).filter(x => /^\p{L}/u.test(x)); return ((p[0]?.[0] ?? '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() }
const vazio = (t: string) => (t.trim() === '' ? null : t.trim())

function traduzir(msg: string): string {
  if (msg.includes('ao menos um administrador')) return 'O ministério precisa ter ao menos um líder ativo.'
  if (msg.includes('membros_email_unico')) return 'Já existe um membro com esse e-mail neste ministério.'
  if (msg.includes('membros_funcao_check')) return 'Funções demais: falta rodar no Supabase a atualização de várias funções.'
  if (msg.includes('membros_email_check')) return 'E-mail inválido.'
  return 'Não foi possível salvar. Confira os dados e tente de novo.'
}

/** Os motivos que o banco dá ao recusar um cargo geral já vêm prontos para mostrar. */
const motivoDoCargo = (msg?: string) => !msg ? 'A conta não foi criada: confira a internet e tente de novo.'
  : /conta no sistema|ao menos um|próprio cargo|coordenador geral/.test(msg) ? msg : 'Tente em Ministérios → Dar um cargo geral.'

const textoAcesso = (a: { email: string; senha: string }) =>
  `Seu acesso ao sistema:\n${location.origin}${location.pathname}\nE-mail: ${a.email}\nSenha provisória: ${a.senha}\nNo primeiro acesso você cria a sua.`
// Com DDD e sem código do país, assume Brasil; sem telefone, a pessoa escolhe o contato no WhatsApp.
function linkWhatsApp(a: { email: string; senha: string; telefone: string }) {
  const n = a.telefone.replace(/\D/g, '')
  return `https://wa.me/${n.length === 10 || n.length === 11 ? '55' + n : n.length > 11 ? n : ''}?text=${encodeURIComponent(textoAcesso(a))}`
}

export function Membros({ ctx, abrir, geral }: { ctx: Contexto; abrir: (v: Vista) => void; geral?: { vinculos: Vinculo[]; abrirMinisterio: (id: string, membroId: string) => void; ficha: string; fichaAberta: () => void } }) {
  const [todos, setTodos] = useState(false)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [funcao, setFuncao] = useState('')
  const [telefone, setTelefone] = useState('')
  const [papel, setPapel] = useState<Papel | 'pastor' | 'coordenador'>('leitor')
  const [erro, setErro] = useState('')
  const [senha, setSenha] = useState('')
  const [recado, setRecado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [ver, setVer] = useState<'lista' | 'organograma'>('lista')
  const [editando, setEditando] = useState('')
  const [aberto, setAberto] = useState('')
  const [adicionando, setAdicionando] = useState(false)
  const [minhaSenha, setMinhaSenha] = useState(false)
  const [tambem, setTambem] = useState<string[]>([])
  const [destino, setDestino] = useState(ctx.vinculo.ministerio.id)
  const [gerais, setGerais] = useState<Map<string, string>>(new Map())
  const [acesso, setAcesso] = useState<{ email: string; senha: string; telefone: string; nova?: boolean } | null>(null)

  useEffect(() => {
    void (async () => {
      const [g, p] = await Promise.all([cliente().rpc('lideranca_geral'), cliente().from('pastores').select('user_id, email')])
      const lideres = Array.isArray(g.data) ? (g.data as { user_id: string; cargo: string; eu: boolean }[]) : []
      const emails = Array.isArray(p.data) ? (p.data as { user_id: string; email: string | null }[]) : []
      setGerais(new Map(emails.flatMap(x => {
        const cargo = lideres.find(l => l.user_id === x.user_id)?.cargo
        return x.email && cargo ? [[x.email.toLowerCase(), GERAL[cargo]] as [string, string]] : []
      })))
    })()
  }, [ctx.membros])

  // Veio da lista de todos os ministérios: abre a ficha assim que o ministério da pessoa carregar.
  const pedida = geral?.ficha && ctx.membros.some(m => m.id === geral.ficha) ? geral.ficha : ''
  useEffect(() => {
    if (!pedida) return
    setTodos(false); setVer('lista'); setErro(''); setEditando(''); setAberto(pedida); geral?.fichaAberta()
  }, [pedida, geral])
  const lidero = [ctx.vinculo, ...ctx.outrosQueLidero]
  const meuGeral = ctx.vinculo.pastor ? ctx.vinculo.cargoGeral ?? 'pastor' : undefined
  const posso = cargosQuePossoDar(ctx.vinculo.papel, meuGeral)
  // No outro ministério marcado, o meu cargo pode ser diferente.
  const possoEm = cargosQuePossoDar(lidero.find(v => v.ministerio.id === destino)?.papel ?? ctx.vinculo.papel, meuGeral)
  const escolhido = ctx.membros.find(m => m.id === aberto)
  const cargoDe = (m: Membro) => gerais.get(m.email?.toLowerCase() ?? '') ?? PAPEL[m.papel]
  const eGeral = (m: Membro) => gerais.has(m.email?.toLowerCase() ?? '')
  const abrirFicha = (id: string) => { setErro(''); setEditando(''); setMinhaSenha(false); setAberto(id) }
  const fecharFicha = () => setAberto('')

  async function adicionar(ev: FormEvent) {
    ev.preventDefault()
    setErro(''); setRecado(''); setAcesso(null)
    const geral = papel === 'pastor' || papel === 'coordenador' ? papel : null
    const mail = email.trim().toLowerCase()
    if (geral && !mail) return setErro(`Para ${GERAL[geral]}, informe o e-mail.`)
    setOcupado(true)
    // A conta é criada por uma função no servidor; o cadastro na equipe vale com ou sem ela.
    let conta = '', novoAcesso: typeof acesso = null, temConta = false
    if (mail) {
      const inicial = senha || gerarSenha()
      const r = await cliente().functions.invoke('adicionar-pessoa', { body: { email: mail, senha: inicial, ministerio: destino } })
      temConta = !r.error
      if (r.error) conta = 'Membro cadastrado, mas a conta com senha não foi criada (função ainda não instalada ou sem conexão).'
      else if (r.data?.jaExistia) conta = 'Membro cadastrado. Esse e-mail já tinha conta: a senha dela continua a mesma.'
      else novoAcesso = { email: mail, senha: inicial, telefone }
    } else conta = 'Membro cadastrado sem acesso: para ele entrar, é preciso um e-mail.'
    const { error } = await cliente().from('membros').insert({
      ministerio_id: destino, nome: nome.trim(), email: vazio(mail), funcao: vazio(funcao), telefone: vazio(telefone), papel: geral ? 'leitor' : papel,
    })
    // A conta já pode ter sido criada: a senha aparece mesmo que o cadastro na equipe falhe.
    // Cargo geral que falhou antes deixa o cadastro feito: com o mesmo e-mail, segue para dar o cargo.
    const jaCadastrado = !!geral && !!error?.message.includes('membros_email_unico')
    if (error && !jaCadastrado) { setOcupado(false); setAcesso(novoAcesso); return setErro(traduzir(error.message)) }
    let semCargo = ''
    if (geral) {
      const r = temConta ? await cliente().rpc('tornar_pastor', { p_email: mail, p_cargo: geral }) : null
      if (!r || r.error) semCargo = `O cargo de ${GERAL[geral]} não foi dado. ${motivoDoCargo(r?.error?.message)}`
    }
    // Mesma pessoa nos outros ministérios marcados; a conta é uma só, ligada pelo e-mail.
    const falhas: string[] = []
    for (const id of tambem.filter(x => x !== destino)) {
      const r = await cliente().from('membros').insert({
        ministerio_id: id, nome: nome.trim(), email: vazio(email)?.toLowerCase() ?? null, telefone: vazio(telefone), papel: 'leitor',
      })
      if (r.error && !r.error.message.includes('membros_email_unico')) falhas.push(lidero.find(v => v.ministerio.id === id)!.ministerio.nome)
    }
    setOcupado(false); setTambem([])
    const avisos = [falhas.length ? `Não entrou em: ${falhas.join(', ')}.` : '', semCargo].filter(Boolean)
    if (avisos.length) setErro(avisos.join(' '))
    setRecado(conta); setAcesso(novoAcesso); setSenha(''); setNome(''); setEmail(''); setFuncao(''); setTelefone(''); setPapel('leitor')
    await ctx.recarregar()
  }

  async function novaSenha(m: Membro) {
    if (!await confirmar(`Criar uma senha nova para ${m.nome}? A senha atual deixa de funcionar.`, 'Criar senha', false)) return
    setErro(''); setRecado(''); setAcesso(null)
    const inicial = gerarSenha()
    const r = await cliente().functions.invoke('adicionar-pessoa', { body: { acao: 'resetar', membro: m.id, senha: inicial } })
    if (r.error || !r.data?.trocada) {
      const corpo = await (r.error as { context?: Response } | null)?.context?.json?.().catch(() => null) as { erro?: string } | null | undefined
      const msg = corpo?.erro ?? ''
      return setErro(/^(Só|Essa|A sua|Não foi)/.test(msg) ? msg : 'Não foi possível trocar. Se é a primeira vez, atualize a função "adicionar-pessoa" no Supabase.')
    }
    fecharFicha()
    setAcesso({ email: r.data.email as string, senha: inicial, telefone: m.telefone ?? '', nova: true })
  }

  async function apagar(m: Membro) {
    const comEle = ctx.emprestimos.filter(e => e.membro_id === m.id).length
    if (comEle) return setErro(`${m.nome} está com ${comEle === 1 ? '1 item emprestado' : `${comEle} itens emprestados`}. Registre a devolução antes de apagar.`)
    if (!await confirmarExclusao(`Apagar ${m.nome} deste ministério? Some das escalas e equipes e não dá para desfazer. Para guardar o histórico, use Desativar.`, 'Apagar')) return
    setErro(''); setRecado(''); setAcesso(null)
    const { data, error } = await cliente().from('membros').delete().eq('id', m.id).select('id')
    if (error || !data?.length) setErro(error ? traduzir(error.message) : 'Não foi possível apagar.')
    else { fecharFicha(); avisar('Membro apagado') }
    await ctx.recarregar()
  }

  /** O banco não move cadastro entre ministérios: entra no destino e fica inativo aqui, sem perder o histórico. */
  async function transferir(m: Membro, para: string) {
    const nomeDestino = geral?.vinculos.find(v => v.ministerio.id === para)?.ministerio.nome
    if (!nomeDestino) return
    setErro(''); setRecado(''); setAcesso(null)
    if (ctx.emprestimos.some(e => e.membro_id === m.id)) return setErro(`${m.nome} está com item emprestado. Registre a devolução antes.`)
    if (m.papel === 'admin' && !ctx.membros.some(x => x.id !== m.id && x.ativo && x.papel === 'admin')) return setErro('Antes de mudar, escolha outro líder para este ministério.')
    if (!await confirmar(`Mudar ${m.nome} para ${nomeDestino}? Fica inativo em ${ctx.vinculo.ministerio.nome}, com o histórico guardado. Confira depois as escalas.`, 'Mudar')) return
    const dados = { nome: m.nome, telefone: m.telefone, funcao: m.funcao, papel: m.papel, ativo: true }
    let { error } = await cliente().from('membros').insert({ ...dados, ministerio_id: para, email: m.email, user_id: m.user_id })
    // Já passou por lá antes: reativa o cadastro antigo.
    if (error?.message.includes('membros_email_unico') && m.email) ({ error } = await cliente().from('membros').update(dados).eq('ministerio_id', para).ilike('email', m.email.replace(/[\\%_]/g, '\\$&')))
    if (error) return setErro(traduzir(error.message))
    const saiu = await cliente().from('membros').update({ ativo: false }).eq('id', m.id)
    if (saiu.error) setErro(`Entrou em ${nomeDestino}, mas continua ativo aqui. ${traduzir(saiu.error.message)}`)
    else { fecharFicha(); avisar(`Mudou para ${nomeDestino}`) }
    await ctx.recarregar()
  }

  async function mudar(m: Membro, campos: Partial<Pick<Membro, 'papel' | 'ativo'>>) {
    setErro('')
    const { error } = await cliente().from('membros').update(campos).eq('id', m.id)
    if (error) setErro(traduzir(error.message))
    await ctx.recarregar()
  }

  return (
    <>
      <h1>Membros</h1>
      <div className="chips" role="group" aria-label="Como ver">{([['lista', 'Lista'], ['organograma', 'Organograma']] as const).map(([k, r]) => <button key={k} className="chip" aria-pressed={ver === k} onClick={() => setVer(k)}>{r}</button>)}</div>
      {ver === 'lista' && geral && !ctx.offline && <div className="chips" role="group" aria-label="De qual ministério">{([[false, ctx.vinculo.ministerio.nome], [true, 'Todos os ministérios']] as const).map(([k, r]) => <button key={r} className="chip" aria-pressed={todos === k} onClick={() => setTodos(k)}>{r}</button>)}</div>}
      {ver === 'lista' && todos && geral && !ctx.offline ? <TodosMembros {...geral} /> : ver === 'organograma' ? <Organograma membros={ctx.membros} extra={id => <VidaDoMembro ctx={ctx} membroId={id} abrir={abrir} />} /> : <>
      {ctx.ehAdmin && <Pedidos ministerioId={ctx.vinculo.ministerio.id} />}
      <div className="card">
        <p className="muted">
          {ctx.ehLider
            ? 'Cadastre quem participa do ministério. Com um e-mail, o membro já consegue entrar.'
            : 'Só o líder e o coordenador cadastram membros. Você pode consultar quem participa.'}
        </p>
      </div>
      {ctx.ehLider && !adicionando && <button type="button" className="btn novo-membro" onClick={() => setAdicionando(true)}>+ Adicionar membro</button>}
      {erro && !escolhido && <p className="erro" role="alert">{erro}</p>}
      {recado && <p className="ok" role="status">{recado}</p>}
      {acesso && <div className="card" role="status" ref={d => d?.scrollIntoView({ block: 'center' })}>
        <p><strong>{acesso.nova ? 'Senha nova criada.' : 'Membro cadastrado.'}</strong> Passe estes dados. A senha só aparece agora e será trocada no primeiro acesso.</p>
        <p>E-mail: <strong>{acesso.email}</strong><br />Senha: <strong>{acesso.senha}</strong></p>
        <div className="acoes">
          <a className="btn" target="_blank" rel="noopener noreferrer" href={linkWhatsApp(acesso)}>Mandar no WhatsApp</a>
          <button type="button" className="btn btn-sec" onClick={() => void navigator.clipboard.writeText(textoAcesso(acesso))}>Copiar</button>
          <button type="button" className="btn btn-sec" onClick={() => setAcesso(null)}>Já passei</button>
        </div>
      </div>}
      <ul className="lista membros-curtos">
        {ctx.membros.map(m => (
          <li key={m.id} className="card membro pessoa">
            <button type="button" className="pessoa-topo" aria-haspopup="dialog" onClick={() => abrirFicha(m.id)}>
              <span className="pessoa-letras" style={{ background: corDe(m.nome) }} aria-hidden="true">{iniciais(m.nome)}</span>
              <span className="linha-corpo">
                <strong>{m.nome}{m.id === ctx.vinculo.membroId ? ' (você)' : ''}</strong>
                <span className="muted">{[cargoDe(m), ...separarFuncoes(m.funcao)].join(' · ')}</span>
                {(!m.ativo || !m.user_id) && <span className="selos">
                  {!m.ativo && <span className="selo selo-neutro">Inativo</span>}
                  {!m.user_id && <span className="selo selo-aviso">Aguardando primeiro acesso</span>}
                </span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {escolhido && (m => <dialog key={m.id} className="ficha-membro" aria-label={`Ficha de ${m.nome}`}
        ref={d => { if (d && !d.open) d.showModal?.() }} onClose={e => { if (e.target === e.currentTarget) fecharFicha() }}
        onClick={e => { if (e.target === e.currentTarget) fecharFicha() }}>
        <div className="ficha-corpo">
          <div className="ficha-topo">
            <span className="pessoa-letras" style={{ background: corDe(m.nome) }} aria-hidden="true">{iniciais(m.nome)}</span>
            <div><h2>{m.nome}</h2><span className="selo selo-info">{cargoDe(m)}</span></div>
            <button type="button" className="btn btn-sec" aria-label="Fechar ficha" onClick={fecharFicha}>✕</button>
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="pessoa-dados">
            {separarFuncoes(m.funcao).length > 0 && <div className="pessoa-funcoes">{separarFuncoes(m.funcao).map(f => <span key={f}>{f}</span>)}</div>}
            {m.email && <span className="muted">{m.email}</span>}
            {m.telefone && <a href={`tel:${m.telefone.replace(/[^\d+]/g, '')}`}>{m.telefone}</a>}
            {!m.email && !m.telefone && <span className="muted">Sem contato</span>}
          </div>
          <VidaDoMembro ctx={ctx} membroId={m.id} abrir={abrir} />
          {eGeral(m) && <p className="acesso-geral">Liderança geral: acessa todos os ministérios.</p>}
          {(ctx.ehAdmin || m.id === ctx.vinculo.membroId) && (
            <div className="pessoa-acoes">
              {ctx.ehLider && posso.includes(m.papel) && !eGeral(m) && <Seletor aria-label={`Cargo de ${m.nome}`} value={m.papel} onChange={e => void mudar(m, { papel: e.target.value as Papel })}>
                {Object.entries(PAPEL).filter(([k]) => posso.includes(k as Cargo)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>}
              {geral && m.ativo && m.id !== ctx.vinculo.membroId && geral.vinculos.length > 1 && <label>Mudar de ministério
                <Seletor aria-label={`Mudar ${m.nome} de ministério`} value="" onChange={e => { if (e.target.value) void transferir(m, e.target.value) }}>
                  <option value="">Escolher…</option>
                  {geral.vinculos.filter(v => v.ministerio.id !== ctx.vinculo.ministerio.id).map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
                </Seletor></label>}
              <div className="pessoa-botoes">
                {ctx.ehAdmin && <button className="btn btn-sec" aria-expanded={editando === m.id} onClick={() => setEditando(editando === m.id ? '' : m.id)}>{ctx.ehLider ? 'Função e permissões' : 'Função'}</button>}
                {m.id === ctx.vinculo.membroId && <button className="btn btn-sec" aria-expanded={minhaSenha} onClick={() => setMinhaSenha(!minhaSenha)}>Trocar minha senha</button>}
                {ctx.ehLider && posso.includes(m.papel) && m.email && m.id !== ctx.vinculo.membroId && <button className="btn btn-sec" onClick={() => void novaSenha(m)}>Nova senha</button>}
                {ctx.ehLider && posso.includes(m.papel) && m.id !== ctx.vinculo.membroId && <button className="btn btn-sec" onClick={() => void mudar(m, { ativo: !m.ativo })}>{m.ativo ? 'Desativar' : 'Reativar'}</button>}
              </div>
              {ctx.ehLider && posso.includes(m.papel) && m.id !== ctx.vinculo.membroId && <button className="pessoa-apagar" onClick={() => void apagar(m)}>Apagar membro</button>}
            </div>
          )}
          {m.id === ctx.vinculo.membroId && minhaSenha && <Senha />}
          {ctx.ehAdmin && editando === m.id && <EditarPessoa ctx={ctx} m={m} fechar={() => setEditando('')} />}
        </div>
      </dialog>)(escolhido)}
      {ctx.ehLider && adicionando && (
        <form className="card form-grande passos" onSubmit={adicionar} ref={d => { if (d && !d.dataset.visto) { d.dataset.visto = '1'; d.scrollIntoView({ block: 'start', behavior: 'smooth' }) } }}>
          <h2>Adicionar membro</h2>
          <fieldset className="passo"><legend><b aria-hidden="true">1</b>Quem é</legend>
            <div className="grade">
              <label>Nome<input autoFocus required minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
              <label>Telefone<input maxLength={30} inputMode="tel" value={telefone} onChange={e => setTelefone(e.target.value)} /></label>
            </div>
          </fieldset>
          <fieldset className="passo"><legend><b aria-hidden="true">2</b>Acesso ao sistema</legend>
            <p className="muted">Com e-mail, o membro já consegue entrar. Sem e-mail, fica só no cadastro.</p>
            <div className="grade">
              <label>E-mail (usado para entrar)<input type="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
              <label>Senha (vazio: o sistema cria uma)<input minLength={8} maxLength={72} autoComplete="off" value={senha} onChange={e => setSenha(e.target.value)} /></label>
            </div>
          </fieldset>
          <fieldset className="passo"><legend><b aria-hidden="true">3</b>No ministério</legend>
            <div className="cargos" role="group" aria-label="Cargo">
              {GRUPOS_CARGO.map(([titulo, cargos]) => {
                const visiveis = cargos.filter(k => possoEm.includes(k))
                return visiveis.length > 0 && <div key={titulo}>
                  <h3>{titulo}</h3>
                  <div>{visiveis.map(k => <button type="button" key={k} aria-pressed={papel === k} onClick={() => setPapel(k)}>
                    <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d={DESENHO_CARGO[k]} /></svg></i>
                    <span><strong>{NOME_CURTO[k]}</strong><small>{SOBRE_CARGO[k]}</small></span>
                    <b aria-hidden="true">{papel === k ? '✓' : ''}</b></button>)}</div>
                </div>
              })}
            </div>
            <div className="grade">
              <label>Ministério<Seletor value={destino} onChange={e => setDestino(e.target.value)}>
                {lidero.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
              </Seletor></label>
              <CampoFuncao ctx={ctx} valor={funcao} mudar={setFuncao} />
            </div>
            <TambemEm opcoes={lidero.filter(v => v.ministerio.id !== destino)} marcados={tambem} mudar={setTambem} />
          </fieldset>
          <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Adicionar'}</button>
            <button type="button" className="btn btn-sec" onClick={() => setAdicionando(false)}>Fechar</button></div>
        </form>
      )}
      </>}
    </>
  )
}
