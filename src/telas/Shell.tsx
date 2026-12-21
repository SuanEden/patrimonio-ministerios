import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { APP_URL } from '../lib/app'
import type { Contexto, Vista } from '../lib/contexto'
import { carregarEmprestimos, carregarEquipamentos, carregarMembros, carregarReservas } from '../lib/dados'
import { lerEtiqueta } from '../lib/etiqueta'
import { bancoDesatualizado, lerCopia, sair, salvarCopia } from '../lib/offline'
import type { Emprestimo, Equipamento, Membro, Reserva, Vinculo } from '../lib/tipos'
import { BuscaGlobal } from './BuscaGlobal'
import { Estoque } from './Estoque'
import { Inicio } from './Inicio'
import { Membros } from './Membros'

const Escanear = lazy(() => import('./Escanear').then(m => ({ default: m.Escanear })))
const Etiquetas = lazy(() => import('./Etiquetas').then(m => ({ default: m.Etiquetas })))
const Inventarios = lazy(() => import('./Inventario').then(m => ({ default: m.Inventarios })))
const Orcamentos = lazy(() => import('./Orcamentos').then(m => ({ default: m.Orcamentos })))
const Relatorios = lazy(() => import('./Relatorios').then(m => ({ default: m.Relatorios })))
const Emprestimos = lazy(() => import('./Emprestimos').then(m => ({ default: m.Emprestimos })))
const Importar = lazy(() => import('./Importar').then(m => ({ default: m.Importar })))
const AgendaTela = lazy(() => import('./Reservas').then(m => ({ default: m.Agenda })))

type Rota = 'inicio' | 'estoque' | 'escanear' | 'etiquetas' | 'inventario' | 'agenda' | 'emprestimos' | 'relatorios' | 'membros' | 'importar' | 'orcamentos' | 'mais'

const ROTAS: { id: Rota; rotulo: string; icone: string; barra: boolean }[] = [
  { id: 'inicio', rotulo: 'Início', icone: '⌂', barra: true },
  { id: 'estoque', rotulo: 'Estoque', icone: '▦', barra: true },
  { id: 'escanear', rotulo: 'Escanear', icone: '⌗', barra: true },
  { id: 'orcamentos', rotulo: 'Orçamentos', icone: '🧾', barra: true },
  { id: 'etiquetas', rotulo: 'Etiquetas QR', icone: '▣', barra: false },
  { id: 'inventario', rotulo: 'Inventário', icone: '☑', barra: false },
  { id: 'agenda', rotulo: 'Reservas', icone: '◷', barra: false },
  { id: 'emprestimos', rotulo: 'Empréstimos', icone: '⇄', barra: false },
  { id: 'relatorios', rotulo: 'Relatórios', icone: '▤', barra: false },
  { id: 'membros', rotulo: 'Membros', icone: '☺', barra: false },
  { id: 'mais', rotulo: 'Mais', icone: '☰', barra: true },
]

interface Pacote { equipamentos: Equipamento[]; membros: Membro[]; emprestimos: Emprestimo[]; reservas: Reserva[] }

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
  const [reservas, setReservas] = useState<Reserva[]>([])
  const [carregado, setCarregado] = useState(false)
  const [offlineDesde, setOfflineDesde] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const pendente = useRef<string | null>(codigoDoLink(vinculos[0].ministerio.sigla))
  const offline = offlineDesde !== null
  const podeEditar = atual.papel !== 'leitor' && !offline

  const aplicar = useCallback((p: Pacote) => { setEquipamentos(p.equipamentos); setMembros(p.membros); setEmprestimos(p.emprestimos); setReservas(p.reservas) }, [])

  const recarregar = useCallback(async () => {
    const m = atual.ministerio.id
    try {
      // Os itens principais são obrigatórios; empréstimos e reservas não derrubam o app se o banco ainda não tiver essas tabelas.
      const [equipamentos, membros, emprestimos, reservas] = await Promise.all([
        carregarEquipamentos(m), carregarMembros(m), carregarEmprestimos(m).catch(() => []), carregarReservas(m).catch(() => []),
      ])
      const pacote = { equipamentos, membros, emprestimos, reservas }
      aplicar(pacote); salvarCopia(m, pacote); setOfflineDesde(null); setErro('')
    } catch (e) {
      const copia = lerCopia<Pacote>(m)
      if (bancoDesatualizado(e)) setErro('O banco de dados precisa ser atualizado: rode os arquivos SQL pendentes no Supabase (veja o README).')
      else if (copia) { aplicar(copia.dados); setOfflineDesde(copia.em); setErro('') }
      else setErro('Não foi possível carregar o estoque. Verifique a conexão.')
    }
    setCarregado(true)
  }, [atual.ministerio.id, aplicar])

  useEffect(() => { void recarregar() }, [recarregar])
  useEffect(() => {
    const voltou = () => void recarregar()
    window.addEventListener('online', voltou)
    return () => window.removeEventListener('online', voltou)
  }, [recarregar])

  const ctx: Contexto = useMemo(() => ({
    vinculo: atual, equipamentos, membros, emprestimos, reservas, offline, recarregar, podeEditar, ehAdmin: atual.papel === 'admin' && !offline,
  }), [atual, equipamentos, membros, emprestimos, reservas, offline, recarregar, podeEditar])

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

  const titulo = ROTAS.find(r => r.id === rota)?.rotulo ?? ''
  const noBarra = ['inicio', 'estoque', 'escanear', 'orcamentos', 'mais']
  return (
    <div className="shell">
      <nav className="lateral" aria-label="Navegação principal">
        <strong className="marca">Patrimônio</strong>
        {vinculos.length > 1 ? (
          <select aria-label="Ministério" value={atual.ministerio.id} onChange={e => { setAtual(vinculos.find(v => v.ministerio.id === e.target.value)!); setCarregado(false); setVista({ t: 'lista' }) }}>
            {vinculos.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
          </select>
        ) : <span className="muted">{atual.ministerio.nome}</span>}
        {ROTAS.filter(r => r.id !== 'mais').map(r => (
          <button key={r.id} aria-current={rota === r.id ? 'page' : undefined} onClick={() => ir(r.id)}>
            <span aria-hidden="true">{r.icone}</span>{r.rotulo}
          </button>
        ))}
        <button aria-current={rota === 'mais' ? 'page' : undefined} onClick={() => ir('mais')}><span aria-hidden="true">☰</span>Mais</button>
        <button onClick={() => void sair()}>Sair</button>
      </nav>
      <main className="conteudo">
        <div className="topo no-print">
          <p className="muted">{atual.ministerio.nome} · {{ admin: 'administrador', editor: 'editor', leitor: 'leitor' }[atual.papel]}</p>
          <BuscaGlobal itens={equipamentos} aoEscolher={id => abrir({ t: 'detalhe', id })} />
        </div>
        {offline && <p className="aviso no-print" role="status">Sem conexão: mostrando a cópia de {new Date(offlineDesde!).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Só consulta; para alterar, volte a ficar online.</p>}
        {erro && <p className="erro" role="alert">{erro} <button className="link" onClick={() => void recarregar()}>Tentar de novo</button></p>}
        {aviso && <p className="erro" role="alert">{aviso}</p>}
        {!carregado && !erro && <p className="muted" role="status">Carregando estoque…</p>}
        {rota === 'inicio' && <Inicio ctx={ctx} abrir={abrir} />}
        {rota === 'estoque' && <Estoque ctx={ctx} vista={vista} setVista={setVista} />}
        {rota === 'membros' && <Membros ctx={ctx} />}
        <Suspense fallback={<p className="muted" role="status">Carregando…</p>}>
          {rota === 'escanear' && <Escanear siglaPadrao={atual.ministerio.sigla} aoLer={abrirCodigo} />}
          {rota === 'etiquetas' && <Etiquetas ctx={ctx} />}
          {rota === 'inventario' && !offline && <Inventarios ctx={ctx} />}
          {rota === 'agenda' && <AgendaTela ctx={ctx} abrir={abrir} />}
          {rota === 'emprestimos' && !offline && <Emprestimos ctx={ctx} />}
          {rota === 'relatorios' && <Relatorios ctx={ctx} />}
          {rota === 'orcamentos' && !offline && <Orcamentos ctx={ctx} />}
          {rota === 'importar' && !offline && <Importar ctx={ctx} />}
          {['inventario', 'emprestimos', 'orcamentos', 'importar'].includes(rota) && offline && <><h1>{titulo}</h1><div className="card"><p>Esta área precisa de conexão.</p></div></>}
        </Suspense>
        {rota === 'mais' && (
          <>
            <h1>Mais</h1>
            <div className="card form-grande">
              {ROTAS.filter(r => !noBarra.includes(r.id)).map(r => <button key={r.id} className="btn btn-sec" onClick={() => ir(r.id)}>{r.rotulo}</button>)}
              {ctx.ehAdmin && <button className="btn btn-sec" onClick={() => ir('importar')}>Importar planilha</button>}
              <button className="btn btn-sec" onClick={trocarTema}>Alternar tema claro/escuro</button>
              <button className="btn btn-sec" onClick={() => void sair()}>Sair</button>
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
