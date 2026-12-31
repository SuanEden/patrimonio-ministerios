import { useState } from 'react'
import { createPortal } from 'react-dom'
import { alternarFuncao, separarFuncoes, sugerirFuncoes } from '../lib/funcoes'
import type { Contexto } from '../lib/contexto'
import { Icone } from '../lib/icones'

/** Mesma janela do Cargo (folha no celular), mas aceita várias funções e permite criar uma nova. */
export function CampoFuncao({ ctx, valor, mudar, emLinha }: { ctx: Contexto; valor: string; mudar: (v: string) => void; emLinha?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [nova, setNova] = useState('')
  const marcadas = separarFuncoes(valor)
  // A ordem não muda ao tocar; uma função recém-criada entra no fim.
  const base = sugerirFuncoes(ctx.vinculo.ministerio.nome, ctx.membros.flatMap(m => separarFuncoes(m.funcao)))
  const opcoes = [...base, ...marcadas.filter(f => !base.includes(f))]

  function criar() {
    const f = nova.replace(/,/g, ' ').trim()
    if (f && !marcadas.includes(f)) mudar(alternarFuncao(valor, f))
    setNova('')
  }

  if (emLinha) return (
    <div className="funcoes-linha" role="group" aria-label="Função principal">
      <div>{opcoes.map(o => <button type="button" key={o} aria-pressed={marcadas.includes(o)} onClick={() => mudar(alternarFuncao(valor, o))}><span>{o}</span><b aria-hidden="true">{marcadas.includes(o) ? '✓' : ''}</b></button>)}</div>
      <div className="nova-funcao">
        <input aria-label="Nova função" placeholder="Nova função" maxLength={40} value={nova} onChange={e => setNova(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); criar() } }} />
        <button type="button" className="btn btn-sec" disabled={!nova.trim()} onClick={criar}>Criar</button>
      </div>
    </div>
  )

  return (
    <div className="campo-funcao">
      <span>Função</span>
      <button type="button" className="seletor" aria-haspopup="dialog" aria-label={`Função: ${marcadas.join(', ') || 'nenhuma'}`} onClick={() => setAberto(true)}>
        <span>{marcadas.join(', ') || 'Escolher…'}</span><Icone nome="abrir" tamanho={18} />
      </button>
      {aberto && createPortal(
        <dialog className="folha-opcoes" aria-label="Escolha as funções" onClose={() => setAberto(false)}
          ref={d => { if (d && !d.open) d.showModal() }} onClick={e => { if (e.target === e.currentTarget) setAberto(false) }}>
          <ul>{opcoes.map(o => (
            <li key={o}>
              <button type="button" aria-pressed={marcadas.includes(o)} onClick={() => mudar(alternarFuncao(valor, o))}>
                {o}{marcadas.includes(o) && <Icone nome="certo" tamanho={18} />}
              </button>
            </li>
          ))}</ul>
          <div className="nova-funcao">
            <input aria-label="Nova função" placeholder="Nova função" maxLength={40} value={nova} onChange={e => setNova(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); criar() } }} />
            <button type="button" className="btn btn-sec" disabled={!nova.trim()} onClick={criar}>Criar</button>
            <button type="button" className="btn" onClick={() => { criar(); setAberto(false) }}>Pronto</button>
          </div>
        </dialog>, document.body)}
    </div>
  )
}
