import { useState } from 'react'
import { createPortal } from 'react-dom'
import { alternarFuncao, separarFuncoes, sugerirFuncoes } from '../lib/funcoes'
import type { Contexto } from '../lib/contexto'
import { Icone } from '../lib/icones'

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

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

  if (emLinha) {
    const busca = simples(nova)
    const achadas = opcoes.filter(o => simples(o).includes(busca))
    const nenhumaIgual = !!busca && !opcoes.some(o => simples(o) === busca)
    const marcar = (o: string) => { mudar(alternarFuncao(valor, o)); setNova('') }
    return (
      <div className="funcoes-busca" role="group" aria-label="Função principal">
        {marcadas.length > 0 && <div className="marcadas">{marcadas.map(f => <button type="button" key={f} aria-label={`Tirar ${f}`} onClick={() => mudar(alternarFuncao(valor, f))}>{f} <b aria-hidden="true">✕</b></button>)}</div>}
        <input type="search" aria-label="Buscar ou criar função" placeholder="Buscar ou criar função…" maxLength={40} value={nova} onChange={e => setNova(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (nenhumaIgual && !achadas.length) criar(); else if (busca && achadas[0] && !marcadas.includes(achadas[0])) marcar(achadas[0]) } }} />
        <div className="achadas">
          {achadas.map(o => <button type="button" key={o} aria-pressed={marcadas.includes(o)} onClick={() => marcar(o)}><b aria-hidden="true">{marcadas.includes(o) ? '✓' : ''}</b>{o}</button>)}
          {nenhumaIgual && <button type="button" className="criar" onClick={criar}><b aria-hidden="true">+</b>Criar “{nova.trim()}”</button>}
        </div>
      </div>
    )
  }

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
