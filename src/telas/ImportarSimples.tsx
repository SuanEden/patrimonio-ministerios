import { useState } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { lerMembros, lerNomes, semAcento, type Destino } from '../lib/destinos'
import { PAPEL } from '../lib/formato'
import { confirmar } from '../lib/interacao'
import { useLocais } from '../lib/locais'
import { siglaLivre } from '../lib/ministerios'
import { gerarSenha } from '../lib/senha'

interface Entrada { nome: string; detalhe: string; repetido: boolean; gravar: () => Promise<string | null> }

/** Locais, membros e ministérios: mostra o que vai entrar e só grava depois de confirmar. */
export function ImportarSimples({ ctx, destino, linhas, meuNome, aoMudar, fechar }: {
  ctx: Contexto; destino: Exclude<Destino, 'estoque'>; linhas: string[][]; meuNome: string; aoMudar: () => Promise<void>; fechar: () => void
}) {
  const { locais } = useLocais(ctx.vinculo.ministerio.id)
  const [ocupado, setOcupado] = useState('')
  const [fim, setFim] = useState<{ ok: number; falhas: string[] } | null>(null)
  const [acessos, setAcessos] = useState<string[]>([])
  const m = ctx.vinculo.ministerio.id
  const lidero = [ctx.vinculo, ...ctx.outrosQueLidero].map(v => v.ministerio)

  function entradas(): Entrada[] {
    if (destino === 'locais') {
      const ja = new Set((locais ?? []).map(l => semAcento(l.nome)))
      return lerNomes(linhas, 'local', 'locais', 'sala', 'nome').map(nome => ({ nome, detalhe: ctx.vinculo.ministerio.nome, repetido: ja.has(semAcento(nome)),
        gravar: async () => (await cliente().from('locais').insert({ ministerio_id: m, nome })).error ? 'não entrou' : null }))
    }
    if (destino === 'ministerios') {
      const siglas = lidero.map(x => x.sigla)
      const ja = new Set(lidero.map(x => semAcento(x.nome)))
      const colSigla = linhas[0].map(semAcento).indexOf('sigla')
      const colNome = Math.max(0, linhas[0].map(semAcento).findIndex(t => t === 'ministerio' || t === 'nome'))
      return lerNomes(linhas, 'ministerio', 'nome').map(nome => {
        const escrita = colSigla < 0 ? '' : (linhas.find(r => semAcento(r[colNome] ?? '') === semAcento(nome))?.[colSigla] ?? '').trim().toUpperCase()
        const sigla = /^[A-Z]{2,4}$/.test(escrita) && !siglas.includes(escrita) ? escrita : siglaLivre(nome, siglas)
        siglas.push(sigla)
        return { nome, detalhe: `Sigla ${sigla}`, repetido: ja.has(semAcento(nome)),
          gravar: async () => (await cliente().rpc('criar_ministerio', { p_nome: nome, p_sigla: sigla, p_nome_membro: meuNome })).error ? 'não foi criado' : null }
      })
    }
    const jaEmail = new Set(ctx.membros.map(x => x.email?.toLowerCase()).filter(Boolean))
    const jaNome = new Set(ctx.membros.map(x => semAcento(x.nome)))
    return lerMembros(linhas).map(p => {
      const alvo = p.ministerio ? lidero.find(x => semAcento(x.nome) === semAcento(p.ministerio)) : ctx.vinculo.ministerio
      return {
        nome: p.nome, detalhe: [alvo?.nome ?? `ministério "${p.ministerio}" não encontrado`, PAPEL[p.papel], p.funcao, p.email ?? 'sem e-mail'].filter(Boolean).join(' · '),
        repetido: !alvo || (alvo.id === m && (p.email ? jaEmail.has(p.email) : jaNome.has(semAcento(p.nome)))),
        gravar: async () => {
          // Com e-mail, cria a conta do mesmo jeito do "Adicionar membro".
          let senha = ''
          if (p.email) {
            const inicial = gerarSenha()
            const r = await cliente().functions.invoke('adicionar-pessoa', { body: { email: p.email, senha: inicial, ministerio: alvo!.id } })
            if (!r.error && !r.data?.jaExistia) senha = inicial
          }
          const { error } = await cliente().from('membros').insert({ ministerio_id: alvo!.id, nome: p.nome, email: p.email, telefone: p.telefone, funcao: p.funcao, papel: p.papel })
          if (senha) setAcessos(a => [...a, `${p.nome} · ${p.email} · senha provisória: ${senha}`])
          return error ? (error.message.includes('membros_email_unico') ? 'já cadastrado' : 'não entrou') : null
        },
      }
    })
  }

  const lista = entradas()
  const novas = lista.filter(e => !e.repetido)
  const contar = (n: number) => `${n} ${{ locais: ['local', 'locais'], membros: ['membro', 'membros'], ministerios: ['ministério', 'ministérios'] }[destino][n === 1 ? 0 : 1]}`

  async function importar() {
    if (!await confirmar(`Importar ${contar(novas.length)}? Os que já existem ficam de fora.`, 'Importar')) return
    const falhas: string[] = []
    let ok = 0
    for (const e of novas) {
      setOcupado(`Importando… ${ok + falhas.length + 1} de ${novas.length}`)
      const erro = await e.gravar()
      if (erro) falhas.push(`${e.nome}: ${erro}`); else ok++
    }
    setFim({ ok, falhas }); setOcupado('')
    await ctx.recarregar()
    if (destino === 'ministerios' && ok) await aoMudar()
  }

  if (destino === 'locais' && locais === null) return <p className="muted" role="status">Carregando os locais…</p>
  if (fim) return (
    <div role="status">
      <p className="ok">{contar(fim.ok)} {fim.ok === 1 ? 'importado' : 'importados'}.</p>
      {fim.falhas.length > 0 && <ul className="erro">{fim.falhas.map(f => <li key={f}>{f}</li>)}</ul>}
      {acessos.length > 0 && <>
        <p><strong>Guarde agora:</strong> as senhas só aparecem desta vez.</p>
        <pre className="mensagem-zap">{acessos.join('\n')}</pre>
        <div className="acoes"><button type="button" className="btn btn-sec" onClick={() => void navigator.clipboard.writeText(acessos.join('\n'))}>Copiar senhas</button></div>
      </>}
    </div>
  )
  return (
    <>
      <ul className="destinos">{lista.slice(0, 30).map((e, i) => (
        <li key={`${e.nome}-${i}`} className={e.repetido ? 'fora' : undefined}><strong>{e.nome}</strong><span className="muted">{e.detalhe}{e.repetido ? ' · fica de fora' : ''}</span></li>
      ))}</ul>
      {lista.length > 30 && <p className="muted">… e mais {lista.length - 30}.</p>}
      <div className="acoes">
        <button type="button" className="btn" disabled={!novas.length || !!ocupado} onClick={() => void importar()}>{ocupado || `Importar ${contar(novas.length)}`}</button>
        <button type="button" className="btn btn-sec" onClick={fechar}>Tirar este arquivo</button>
      </div>
    </>
  )
}
