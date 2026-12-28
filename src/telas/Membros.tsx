import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { PAPEL } from '../lib/formato'
import type { Membro, Papel } from '../lib/tipos'
import { Seletor } from './Seletor'
import { Pedidos } from './Acessos'
import { Organograma } from './Organograma'
import { EditarPessoa } from './EditarPessoa'
import { CampoFuncao } from './CampoFuncao'
import { TambemEm } from './TambemEm'

const vazio = (t: string) => (t.trim() === '' ? null : t.trim())

function traduzir(msg: string): string {
  if (msg.includes('ao menos um administrador')) return 'O ministério precisa ter ao menos um líder ativo.'
  if (msg.includes('membros_email_unico')) return 'Já existe um membro com esse e-mail neste ministério.'
  if (msg.includes('membros_funcao_check')) return 'Funções demais: falta rodar no Supabase a atualização de várias funções.'
  if (msg.includes('membros_email_check')) return 'E-mail inválido.'
  return 'Não foi possível salvar. Confira os dados e tente de novo.'
}

export function Membros({ ctx }: { ctx: Contexto }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [funcao, setFuncao] = useState('')
  const [telefone, setTelefone] = useState('')
  const [papel, setPapel] = useState<Papel>('leitor')
  const [erro, setErro] = useState('')
  const [senha, setSenha] = useState('')
  const [recado, setRecado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [ver, setVer] = useState<'lista' | 'organograma'>('lista')
  const [editando, setEditando] = useState('')
  const [tambem, setTambem] = useState<string[]>([])
  const [destino, setDestino] = useState(ctx.vinculo.ministerio.id)

  const lidero = [ctx.vinculo, ...ctx.outrosQueLidero]

  async function adicionar(ev: FormEvent) {
    ev.preventDefault()
    setErro(''); setRecado('')
    setOcupado(true)
    // A conta é criada por uma função no servidor; o cadastro na equipe vale com ou sem ela.
    let conta = ''
    if (senha && email.trim()) {
      const r = await cliente().functions.invoke('adicionar-pessoa', { body: { email: email.trim(), senha, ministerio: destino } })
      conta = r.error ? 'Pessoa cadastrada, mas a conta com senha não foi criada (função ainda não instalada ou sem conexão).'
        : r.data?.jaExistia ? 'Pessoa cadastrada. Esse e-mail já tinha conta: a senha dela continua a mesma.'
          : 'Pessoa cadastrada. Passe o e-mail e a senha inicial para ela.'
    }
    const { error } = await cliente().from('membros').insert({
      ministerio_id: destino, nome: nome.trim(), email: vazio(email)?.toLowerCase() ?? null,
      funcao: vazio(funcao), telefone: vazio(telefone), papel,
    })
    if (error) { setOcupado(false); return setErro(traduzir(error.message)) }
    // Mesma pessoa nos outros ministérios marcados; a conta é uma só, ligada pelo e-mail.
    const falhas: string[] = []
    for (const id of tambem.filter(x => x !== destino)) {
      const r = await cliente().from('membros').insert({
        ministerio_id: id, nome: nome.trim(), email: vazio(email)?.toLowerCase() ?? null, telefone: vazio(telefone), papel: 'leitor',
      })
      if (r.error && !r.error.message.includes('membros_email_unico')) falhas.push(lidero.find(v => v.ministerio.id === id)!.ministerio.nome)
    }
    setOcupado(false); setTambem([])
    if (falhas.length) setErro(`Não entrou em: ${falhas.join(', ')}.`)
    setRecado(conta); setSenha(''); setNome(''); setEmail(''); setFuncao(''); setTelefone(''); setPapel('leitor')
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
      <h1>Pessoas</h1>
      <div className="chips" role="group" aria-label="Como ver">{([['lista', 'Lista'], ['organograma', 'Organograma']] as const).map(([k, r]) => <button key={k} className="chip" aria-pressed={ver === k} onClick={() => setVer(k)}>{r}</button>)}</div>
      {ver === 'organograma' ? <Organograma membros={ctx.membros} /> : <>
      {ctx.ehAdmin && <Pedidos ministerioId={ctx.vinculo.ministerio.id} />}
      <div className="card">
        <p className="muted">
          {ctx.ehLider
            ? 'Cadastre quem participa do ministério. Com uma senha inicial, a pessoa já consegue entrar.'
            : 'Só o líder cadastra pessoas. Você pode consultar quem participa.'}
        </p>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {recado && <p className="ok" role="status">{recado}</p>}
      <ul className="lista">
        {ctx.membros.map(m => (
          <li key={m.id} className="card membro">
            <div className="linha-corpo">
              <strong>{m.nome}{m.id === ctx.vinculo.membroId ? ' (você)' : ''}</strong>
              <span className="muted">{[m.funcao, m.email, m.telefone].filter(Boolean).join(' · ') || 'Sem contato'}</span>
              <span className="selos">
                <span className={`selo ${m.ativo ? 'selo-ok' : 'selo-neutro'}`}>{m.ativo ? 'Ativo' : 'Inativo'}</span>
                <span className="selo selo-info">{PAPEL[m.papel]}</span>
                {!m.user_id && <span className="selo selo-aviso">Aguardando primeiro acesso</span>}
              </span>
            </div>
            {ctx.ehAdmin && (
              <div className="acoes">
                {ctx.ehLider && <Seletor aria-label={`Cargo de ${m.nome}`} value={m.papel} onChange={e => void mudar(m, { papel: e.target.value as Papel })}>
                  {Object.entries(PAPEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Seletor>}
                <button className="btn btn-sec" aria-expanded={editando === m.id} onClick={() => setEditando(editando === m.id ? '' : m.id)}>{ctx.ehLider ? 'Função e permissões' : 'Função'}</button>
                {ctx.ehLider && <button className="btn btn-sec" onClick={() => void mudar(m, { ativo: !m.ativo })}>{m.ativo ? 'Desativar' : 'Reativar'}</button>}
              </div>
            )}
            {ctx.ehAdmin && editando === m.id && <EditarPessoa ctx={ctx} m={m} fechar={() => setEditando('')} />}
          </li>
        ))}
      </ul>
      {ctx.ehLider && (
        <form className="card form-grande" onSubmit={adicionar}>
          <h2>Adicionar pessoa</h2>
          <div className="grade">
            <label>Ministério<Seletor value={destino} onChange={e => setDestino(e.target.value)}>
              {lidero.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
            </Seletor></label>
            <label>Nome<input required minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label>E-mail (usado para entrar)<input type="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>Senha inicial (opcional, 8 ou mais)<input minLength={8} maxLength={72} autoComplete="off" value={senha} onChange={e => setSenha(e.target.value)} /></label>
            <CampoFuncao ctx={ctx} valor={funcao} mudar={setFuncao} />
            <label>Telefone<input maxLength={30} inputMode="tel" value={telefone} onChange={e => setTelefone(e.target.value)} /></label>
            <label>Cargo
              <Seletor value={papel} onChange={e => setPapel(e.target.value as Papel)}>
                {Object.entries(PAPEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Seletor>
            </label>
          </div>
          <TambemEm opcoes={lidero.filter(v => v.ministerio.id !== destino)} marcados={tambem} mudar={setTambem} />
          <p className="muted">Líder: tudo no ministério, inclusive pessoas. Coordenador: ajuda o líder em tudo, menos colocar e apagar pessoas. Liderado: consulta e escaneia.</p>
          <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Adicionar'}</button></div>
        </form>
      )}
      </>}
    </>
  )
}
