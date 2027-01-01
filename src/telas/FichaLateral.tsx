import { linkConversa } from '../lib/lista'
import { useState } from 'react'
import type { Contexto, Vista } from '../lib/contexto'
import { separarFuncoes } from '../lib/funcoes'
import type { Membro, Vinculo } from '../lib/tipos'
import { iniciais } from '../lib/comQuem'
import { corDe } from '../lib/cores'
import { EditarDados } from './EditarDados'
import { EditarPessoa } from './EditarPessoa'
import { MinisteriosDaPessoa } from './MinisteriosDaPessoa'
import { Senha } from './Senha'
import { VidaDoMembro } from './VidaDoMembro'

interface Props {
  ctx: Contexto; m: Membro; cargo: string; erro: string; eu: boolean; abaixo: boolean; ministerios: Vinculo[]
  abrir: (v: Vista) => void; fechar: () => void; novaSenha: () => void; ativar: () => void; apagar: () => void
}

/** Ficha ao lado da lista, em abas. */
export function FichaLateral({ ctx, m, cargo, erro, eu, abaixo, ministerios, abrir, fechar, novaSenha, ativar, apagar }: Props) {
  const abas = [...(ctx.ehAdmin ? ['Ministérios'] : []), 'Dados', 'Agenda e itens', ...(ctx.ehAdmin ? ['Função'] : [])]
  const [aba, setAba] = useState(abas[0]!)
  const [editando, setEditando] = useState(false)
  const [minhaSenha, setMinhaSenha] = useState(false)
  const [versao, setVersao] = useState(0)
  const podeEditar = ctx.ehAdmin && (eu || abaixo)
  const podeMandar = ctx.ehLider && abaixo && !eu
  const telefone = m.telefone?.replace(/[^\d+]/g, '') ?? ''
  const funcoes = separarFuncoes(m.funcao)

  return (
    <aside className="ficha-lateral" aria-label={`Ficha de ${m.nome}`} onKeyDown={e => { if (e.key === 'Escape') fechar() }}
      ref={d => { if (d && !d.dataset.visto) { d.dataset.visto = '1'; if (window.matchMedia('(max-width: 899px)').matches) d.scrollIntoView({ block: 'start' }) } }}>
      <header>
        <button type="button" className="ficha-fechar" aria-label="Fechar ficha" onClick={fechar}>✕</button>
        <div className="ficha-quem">
          <span className="pessoa-letras" style={{ background: corDe(m.nome) }} aria-hidden="true">{iniciais(m.nome)}</span>
          <div><h2>{m.nome}</h2><span className="ficha-cargo">{[cargo, ...funcoes].join(' · ')}</span></div>
        </div>
        <div className="ficha-atalhos">
          {telefone && <a target="_blank" rel="noopener noreferrer" href={`https://wa.me/${telefone.replace('+', '')}`}>WhatsApp</a>}
          {telefone && <a href={linkConversa(telefone)} target="_blank" rel="noopener noreferrer" title="Abre a conversa no WhatsApp: toque no ícone de telefone">Ligar</a>}
          {podeEditar && <button type="button" onClick={() => { setAba('Dados'); setEditando(true) }}>Editar</button>}
        </div>
      </header>
      <div className="ficha-abas" role="tablist">
        {abas.map(a => <button key={a} type="button" role="tab" aria-selected={aba === a} onClick={() => setAba(a)}>{a}</button>)}
      </div>
      <div key={aba} className="ficha-conteudo" role="tabpanel">
        {erro && <p className="erro" role="alert">{erro}</p>}
        {aba === 'Função' && <EditarPessoa key={versao} ctx={ctx} m={m} fechar={() => setVersao(versao + 1)} />}
        {aba === 'Ministérios' && <MinisteriosDaPessoa ctx={ctx} m={m} ministerios={ministerios} fechar={fechar} />}
        {aba === 'Dados' && <>
          {editando ? <EditarDados ctx={ctx} m={m} fechar={() => setEditando(false)} /> : <dl>
            <dt>E-mail</dt><dd>{m.email ?? 'Sem e-mail'}</dd>
            <dt>Telefone</dt><dd>{m.telefone ?? 'Sem telefone'}</dd>
          </dl>}
          {!editando && podeEditar && <button type="button" className="btn btn-sec" onClick={() => setEditando(true)}>Editar dados</button>}
          {eu && <button type="button" className="btn btn-sec" aria-expanded={minhaSenha} onClick={() => setMinhaSenha(!minhaSenha)}>Trocar minha senha</button>}
          {eu && minhaSenha && <Senha />}
          {podeMandar && m.email && <button type="button" className="btn btn-sec" onClick={novaSenha}>Nova senha</button>}
        </>}
        {aba === 'Agenda e itens' && <VidaDoMembro ctx={ctx} membroId={m.id} abrir={abrir} />}
      </div>
      {podeMandar && <footer>
        <button type="button" onClick={ativar}>{m.ativo ? 'Desativar' : 'Reativar'}</button>
        <button type="button" onClick={apagar}>Apagar membro</button>
      </footer>}
    </aside>
  )
}
