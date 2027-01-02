import { eCoordenador } from '../lib/cargos'
import { separarFuncoes } from '../lib/funcoes'
import { iniciais } from '../lib/comQuem'
import { corDe } from '../lib/cores'
import type { Membro } from '../lib/tipos'

/** Quem tem cada cargo e cada função no ministério, e o que cada cargo pode fazer. */
export function CargosFuncoes({ membros, tesoureiro, geralDe, abrir }: { membros: Membro[]; tesoureiro: (m: Membro) => boolean; geralDe: (m: Membro) => string; abrir: (id: string) => void }) {
  const ativos = membros.filter(m => m.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const lideres = ativos.filter(m => m.papel === 'admin')
  const cargos: [string, string, Membro[]][] = [
    ['Líder do ministério', 'Faz tudo no ministério. Dá os cargos de coordenador, tesoureiro e liderado.', lideres],
    ['Coordenador', 'Ajuda o líder. Muda só os liderados.', ativos.filter(eCoordenador)],
    ['Tesoureiro', 'Cuida só do caixa do ministério.', ativos.filter(tesoureiro)],
    ['Liderado', 'Vê as escalas, confirma presença e usa as rotinas.', ativos.filter(m => m.papel === 'leitor' && !tesoureiro(m) && !geralDe(m))],
  ]
  const gerais = ativos.filter(m => geralDe(m))
  const funcoes = [...new Set(ativos.flatMap(m => separarFuncoes(m.funcao)))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const pessoas = (l: Membro[], extra?: (m: Membro) => string) => (
    <div className="cf-pessoas">{l.map(m => <button key={m.id} type="button" title={m.nome} onClick={() => abrir(m.id)}>
      <i style={{ background: corDe(m.nome) }} aria-hidden="true">{iniciais(m.nome)}</i>
      <span>{m.nome}{extra && ` · ${extra(m)}`}</span></button>)}</div>
  )
  return (
    <div className="cargos-funcoes">
      <h2 className="secao-titulo">Cargos</h2>
      <div className="cf-quadros">
        {gerais.length > 0 && <section className="card" aria-label="Liderança geral"><h2>Liderança geral <small>{gerais.length}</small></h2>{pessoas(gerais, geralDe)}</section>}
        {cargos.map(([titulo, sobre, l]) => <section key={titulo} className="card" aria-label={titulo}>
          <h2>{titulo} <small>{l.length}</small></h2>
          <p className="muted">{sobre}</p>
          {l.length ? pessoas(l) : <p className="muted">{(titulo === 'Coordenador' || titulo === 'Tesoureiro') && lideres.length ? `Ninguém: quem ocupa é ${lideres.map(m => m.nome).join(', ')}.` : 'Ninguém.'}</p>}
        </section>)}
      </div>
      <h2 className="secao-titulo">Funções</h2>
      {funcoes.length === 0 && <p className="muted">Nenhuma função cadastrada. Ela é escolhida na ficha da pessoa.</p>}
      <div className="cf-quadros">
        {funcoes.map(f => {
          const l = ativos.filter(m => separarFuncoes(m.funcao).includes(f))
          return <section key={f} className="card" aria-label={f}><h2>{f} <small className={l.length === 1 ? 'so-um' : undefined}>{l.length === 1 ? 'só 1' : l.length}</small></h2>{pessoas(l)}</section>
        })}
      </div>
    </div>
  )
}
