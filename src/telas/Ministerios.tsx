import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { cliente } from '../lib/dados'
import { MINISTERIOS_PADRAO, semRepetir, siglaLivre } from '../lib/ministerios'
import { Icone } from '../lib/icones'
import { corDe } from '../lib/cores'
import { moeda } from '../lib/formato'
import { partesDoValor } from '../lib/totais'
import { somarPorMinisterio, type Soma } from '../lib/visaoGeral'
import type { Vinculo } from '../lib/tipos'

interface Resumo { id: string; itens: number; pessoas: number }
interface Pastor { user_id: string; nome: string; email: string | null }

/** Tela do pastor: todos os ministérios e quem mais é pastor. */
export function Ministerios({ vinculos, abrir, aoMudar, meuNome }: { vinculos: Vinculo[]; abrir: (id: string) => void; aoMudar: () => Promise<void>; meuNome: string }) {
  const [resumo, setResumo] = useState<Resumo[]>([])
  const [somas, setSomas] = useState<Map<string, Soma> | null>(null)
  const [pastores, setPastores] = useState<Pastor[]>([])
  const [eu, setEu] = useState('')
  const [novo, setNovo] = useState(false)
  const [nome, setNome] = useState('')
  const [sigla, setSigla] = useState('')
  const [email, setEmail] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const [r, p, u] = await Promise.all([
      cliente().rpc('resumo_ministerios'),
      cliente().from('pastores').select('user_id, nome, email').order('criado_em'),
      cliente().auth.getSession(),
    ])
    setResumo(Array.isArray(r.data) ? (r.data as Resumo[]) : [])
    setPastores(Array.isArray(p.data) ? (p.data as Pastor[]) : [])
    setEu(u.data.session?.user.id ?? '')
    setSomas(await somarPorMinisterio().catch(() => null))
  }, [])
  useEffect(() => { void carregar() }, [carregar])

  const nomes = vinculos.map(v => v.ministerio.nome)
  const siglas = vinculos.map(v => v.ministerio.sigla)
  const totalGeral = vinculos.reduce((s, v) => s + (somas?.get(v.ministerio.id)?.valor ?? 0), 0)
  const itensGeral = resumo.reduce((s, r) => s + Number(r.itens), 0)
  const paradas = [...(somas?.values() ?? [])].reduce((s, x) => s + x.manutencao, 0)
  const maior = Math.max(1, ...vinculos.map(v => somas?.get(v.ministerio.id)?.valor ?? 0))
  const faltam = semRepetir(MINISTERIOS_PADRAO, nomes)
  const escolher = (n: string) => { setNome(n); setSigla(siglaLivre(n, siglas)) }

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(''); setOcupado(true)
    const { error } = await cliente().rpc('criar_ministerio', { p_nome: nome, p_sigla: sigla, p_nome_membro: meuNome })
    setOcupado(false)
    if (error) return setErro(error.message.includes('duplicate') ? 'Essa sigla já está em uso.' : 'Não foi possível criar o ministério.')
    setNome(''); setSigla(''); setNovo(false)
    await aoMudar(); await carregar()
  }

  async function apagar(v: Vinculo) {
    if (!window.confirm(`Apagar o ministério ${v.ministerio.nome}? As pessoas dele saem da lista. Isso não pode ser desfeito.`)) return
    setErro('')
    const { error } = await cliente().rpc('apagar_ministerio', { m: v.ministerio.id })
    if (error) return setErro(error.message.includes('ainda tem') ? error.message : 'Não foi possível apagar o ministério.')
    await aoMudar(); await carregar()
  }

  async function mudarPastor(rpc: 'tornar_pastor' | 'remover_pastor', args: Record<string, string>) {
    setErro('')
    const { error } = await cliente().rpc(rpc, args)
    if (error) return setErro(/conta no sistema|ao menos um/.test(error.message) ? error.message : 'Não foi possível salvar.')
    setEmail('')
    await carregar()
  }

  return (
    <>
      <h1>Ministérios</h1>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {somas && <section className="panorama" aria-label="Patrimônio da igreja">
        <p>Patrimônio de todos os ministérios</p>
        <div className="panorama-valor"><strong className="valor">{partesDoValor(moeda(totalGeral))[0]}<span>{partesDoValor(moeda(totalGeral))[1]}</span></strong></div>
        <p>{itensGeral} {itensGeral === 1 ? 'item' : 'itens'}{paradas > 0 && <b className="tom-aviso"> · {paradas} em manutenção</b>}</p>
      </section>}
      {somas && totalGeral > 0 && vinculos.length > 1 && <section className="card comparar" aria-label="Valor por ministério">
        <h2>Valor por ministério</h2>
        <ul>{[...vinculos].sort((a, b) => (somas.get(b.ministerio.id)?.valor ?? 0) - (somas.get(a.ministerio.id)?.valor ?? 0)).map(v => {
          const valor = somas.get(v.ministerio.id)?.valor ?? 0
          return <li key={v.ministerio.id}><span>{v.ministerio.nome}</span>
            <i aria-hidden="true"><b style={{ width: `${Math.round((valor / maior) * 100)}%`, background: corDe(v.ministerio.nome) }} /></i>
            <strong className="valor">{moeda(valor)}</strong></li>
        })}</ul>
      </section>}
      <ul className="lista">{vinculos.map(v => {
        const r = resumo.find(x => x.id === v.ministerio.id)
        return (
          <li key={v.ministerio.id} className="linha-com-acao">
            <button className="linha" onClick={() => abrir(v.ministerio.id)}>
              <span className="bolinha sigla" style={{ ['--cat' as string]: corDe(v.ministerio.nome) }}>{v.ministerio.nome.slice(0, 2)}</span>
              <span className="linha-corpo"><strong>{v.ministerio.nome}</strong>
                {r && <span className="muted">{r.itens} {r.itens === 1 ? 'item' : 'itens'} · {r.pessoas} {r.pessoas === 1 ? 'pessoa' : 'pessoas'}</span>}</span>
              <Icone nome="abrir" tamanho={16} />
            </button>
            {r && Number(r.itens) === 0 && vinculos.length > 1 && <button className="apagar" aria-label={`Apagar ${v.ministerio.nome}`} onClick={() => void apagar(v)}>Apagar</button>}
          </li>
        )
      })}</ul>
      {!novo ? <button className="btn btn-sec" onClick={() => setNovo(true)}>+ Novo ministério</button> : (
        <form className="card form-grande" onSubmit={criar}>
          <h2>Novo ministério</h2>
          {faltam.length > 0 && <div className="sugestoes">{faltam.map(n => <button type="button" key={n} className="chip" onClick={() => escolher(n)}>{n}</button>)}</div>}
          <label>Nome<input required minLength={2} maxLength={80} value={nome} onChange={e => { setNome(e.target.value); setSigla(siglaLivre(e.target.value, siglas)) }} /></label>
          <label>Sigla das etiquetas (2 a 4 letras)<input required pattern="[A-Za-z]{2,4}" value={sigla} onChange={e => setSigla(e.target.value.toUpperCase())} /></label>
          <div className="acoes"><button className="btn" disabled={ocupado}>{ocupado ? 'Criando…' : 'Criar'}</button>
            <button type="button" className="btn btn-sec" onClick={() => setNovo(false)}>Cancelar</button></div>
        </form>
      )}
      <h2 className="secao-titulo">Pastores</h2>
      <ul className="lista">{pastores.map(p => (
        <li key={p.user_id} className="card membro">
          <div className="linha-corpo"><strong>{p.nome}{p.user_id === eu ? ' (você)' : ''}</strong><span className="muted">{p.email}</span></div>
          {pastores.length > 1 && p.user_id !== eu && <div className="acoes"><button className="btn btn-sec" onClick={() => void mudarPastor('remover_pastor', { p_user: p.user_id })}>Remover</button></div>}
        </li>
      ))}</ul>
      <form className="card form-grande" onSubmit={e => { e.preventDefault(); void mudarPastor('tornar_pastor', { p_email: email }) }}>
        <label>Dar acesso de pastor (e-mail de quem já tem conta)<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <button className="btn btn-sec">Tornar pastor</button>
      </form>
    </>
  )
}
