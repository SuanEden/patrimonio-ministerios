import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { APP_URL } from '../lib/app'
import type { Contexto, Vista } from '../lib/contexto'
import { carregarEmprestimos, carregarEquipamentos, carregarMembros } from '../lib/dados'
import { lerEtiqueta } from '../lib/etiqueta'
import type { Emprestimo, Equipamento, Membro, Vinculo } from '../lib/tipos'
import { supabase } from '../lib/supabase'
import { BuscaGlobal } from './BuscaGlobal'
import { Estoque } from './Estoque'
import { Inicio } from './Inicio'
import { Membros } from './Membros'

const Escanear = lazy(() => import('./Escanear').then(m => ({ default: m.Escanear })))
const Etiquetas = lazy(() => import('./Etiquetas').then(m => ({ default: m.Etiquetas })))

type Rota = 'inicio' | 'estoque' | 'escanear' | 'etiquetas' | 'membros' | 'orcamentos' | 'mais'

const ROTAS: { id: Rota; rotulo: string; icone: string; barra: boolean }[] = [
  { id: 'inicio', rotulo: 'Início', icone: '⌂', barra: true },
  { id: 'estoque', rotulo: 'Estoque', icone: '▦', barra: true },
  { id: 'escanear', rotulo: 'Escanear', icone: '⌗', barra: true },
  { id: 'etiquetas', rotulo: 'Etiquetas QR', icone: '▣', barra: false },
  { id: 'membros', rotulo: 'Membros', icone: '☺', barra: false },
  { id: 'orcamentos', rotulo: 'Orçamentos', icone: '🧾', barra: true },
  { id: 'mais', rotulo: 'Mais', icone: '☰', barra: true },
]

/** Código vindo do link da etiqueta (?e= ou ?patrimonio=), lido uma vez ao abrir o app. */
function codigoDoLink(sigla: string): string | null {
  return lerEtiqueta(window.location.href, { appUrl: APP_URL, siglaPadrao: sigla })
}

export function Shell({ vinculos }: { vinculos: Vinculo[] }) {
  const [rota, setRota] = useState<Rota>('inicio')
  const [vista, setVista] = useState<Vista>({ t: 'lista' })
  const [atual, setAtual] = useState(vinculos[0])
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([])
  const [membros, setMembros] = useState<Membro[]>([])
  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([])
  const [carregado, setCarregado] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const pendente = useRef<string | null>(codigoDoLink(vinculos[0].ministerio.sigla))
  const podeEditar = atual.papel !== 'leitor'

  const recarregar = useCallback(async () => {
    try {
      const [eq, mb, em] = await Promise.all([carregarEquipamentos(atual.ministerio.id), carregarMembros(atual.ministerio.id), carregarEmprestimos(atual.ministerio.id)])
      setEquipamentos(eq); setMembros(mb); setEmprestimos(em)
      setErro('')
    } catch {
      setErro('Não foi possível carregar o estoque. Verifique a conexão.')
    }
    setCarregado(true)
  }, [atual.ministerio.id])

  useEffect(() => { void recarregar() }, [recarregar])

  const ctx: Contexto = useMemo(() => ({
    vinculo: atual, equipamentos, membros, emprestimos, recarregar, podeEditar, ehAdmin: atual.papel === 'admin',
  }), [atual, equipamentos, membros, emprestimos, recarregar, podeEditar])

  const ir = useCallback((r: Rota) => { setRota(r); setAviso(''); if (r === 'estoque') setVista({ t: 'lista' }) }, [])
  const abrir = useCallback((v: Vista) => { setRota('estoque'); setVista(v); setAviso('') }, [])

  const abrirCodigo = useCallback((codigo: string) => {
    const e = equipamentos.find(x => x.codigo === codigo)
    if (e) return abrir({ t: 'detalhe', id: e.id })
    if (podeEditar) return abrir({ t: 'form', codigo })
    setRota('inicio')
    setAviso(`A etiqueta ${codigo} ainda não está cadastrada.`)
  }, [equipamentos, podeEditar, abrir])

  // Link de etiqueta: abre o equipamento assim que o estoque carregou.
  useEffect(() => {
    if (!carregado || !pendente.current) return
    const codigo = pendente.current
    pendente.current = null
    window.history.replaceState(null, '', window.location.pathname)
    abrirCodigo(codigo)
  }, [carregado, abrirCodigo])

  function trocarTema() {
    const escuro = document.documentElement.dataset.tema === 'escuro'
    if (escuro) delete document.documentElement.dataset.tema
    else document.documentElement.dataset.tema = 'escuro'
    localStorage.setItem('tema', escuro ? 'claro' : 'escuro')
  }

  const titulo = ROTAS.find(r => r.id === rota)!.rotulo
  return (
    <div className="shell">
      <nav className="lateral" aria-label="Navegação principal">
        <strong className="marca">Patrimônio</strong>
        {vinculos.length > 1 ? (
          <select aria-label="Ministério" value={atual.ministerio.id} onChange={e => { setAtual(vinculos.find(v => v.ministerio.id === e.target.value)!); setCarregado(false); setVista({ t: 'lista' }) }}>
            {vinculos.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
          </select>
        ) : <span className="muted">{atual.ministerio.nome}</span>}
        {ROTAS.map(r => (
          <button key={r.id} aria-current={rota === r.id ? 'page' : undefined} onClick={() => ir(r.id)}>
            <span aria-hidden="true">{r.icone}</span>{r.rotulo}
          </button>
        ))}
        <button onClick={() => supabase?.auth.signOut()}>Sair</button>
      </nav>
      <main className="conteudo">
        <div className="topo no-print">
          <p className="muted">{atual.ministerio.nome} · {{ admin: 'administrador', editor: 'editor', leitor: 'leitor' }[atual.papel]}</p>
          <BuscaGlobal itens={equipamentos} aoEscolher={id => abrir({ t: 'detalhe', id })} />
        </div>
        {erro && <p className="erro" role="alert">{erro} <button className="link" onClick={() => void recarregar()}>Tentar de novo</button></p>}
        {aviso && <p className="erro" role="alert">{aviso}</p>}
        {!carregado && !erro && <p className="muted" role="status">Carregando estoque…</p>}
        {rota === 'inicio' && <Inicio ctx={ctx} abrir={abrir} />}
        {rota === 'estoque' && <Estoque ctx={ctx} vista={vista} setVista={setVista} />}
        <Suspense fallback={<p className="muted" role="status">Carregando…</p>}>
          {rota === 'escanear' && <Escanear siglaPadrao={atual.ministerio.sigla} aoLer={abrirCodigo} />}
          {rota === 'etiquetas' && <Etiquetas ctx={ctx} />}
        </Suspense>
        {rota === 'membros' && <Membros ctx={ctx} />}
        {rota === 'orcamentos' && <><h1>{titulo}</h1><div className="card"><p>Os orçamentos chegam na Etapa 3 do plano.</p></div></>}
        {rota === 'mais' && (
          <>
            <h1>Mais</h1>
            <div className="card form-grande">
              <button className="btn btn-sec" onClick={() => ir('etiquetas')}>Etiquetas QR</button>
              <button className="btn btn-sec" onClick={() => ir('membros')}>Membros</button>
              <button className="btn btn-sec" onClick={trocarTema}>Alternar tema claro/escuro</button>
              <button className="btn btn-sec" onClick={() => supabase?.auth.signOut()}>Sair</button>
            </div>
          </>
        )}
      </main>
      <nav className="barra no-print" aria-label="Navegação principal">
        {ROTAS.filter(r => r.barra).map(r => (
          <button key={r.id} className={r.id === 'escanear' ? 'fab' : undefined} aria-label={r.rotulo}
            aria-current={rota === r.id ? 'page' : undefined} onClick={() => ir(r.id)}>
            <span className="icone" aria-hidden="true">{r.icone}</span>{r.id !== 'escanear' && r.rotulo}
          </button>
        ))}
      </nav>
    </div>
  )
}
