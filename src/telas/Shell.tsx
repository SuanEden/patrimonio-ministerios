import { Locais } from './Locais'
import { MenuSecao } from './MenuSecao'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CARGO_GERAL, PAPEL } from '../lib/formato'
import { APP_URL } from '../lib/app'
import { Icone, type NomeIcone } from '../lib/icones'
import { podeSair, temDigitado } from '../lib/guarda'
import { useInstalar } from '../lib/instalar'
import { notarNovos } from '../lib/efeitos'
import { Marca } from './Marca'
import { Escalados } from './Escalados'
import { ligarSozinho } from '../lib/avisos'
import { trocarTema, useComputador } from '../lib/movimento'
import type { Contexto, Tesoureiro, Vista } from '../lib/contexto'
import { carregarEmprestimos, carregarEquipamentos, carregarMembros, carregarReservas } from '../lib/dados'
import { lerEtiqueta } from '../lib/etiqueta'
import { bancoDesatualizado, lerCopia, sair, salvarCopia } from '../lib/offline'
import type { Emprestimo, Equipamento, Membro, Reserva, Vinculo } from '../lib/tipos'
import { BuscaGlobal } from './BuscaGlobal'
import { Estoque } from './Estoque'
import { Inicio } from './Inicio'
import { Membros } from './Membros'
import { Seletor } from './Seletor'
import { Senha } from './Senha'
import { AbasEstoque, ROTAS_ESTOQUE, type AbaEstoque } from './AbasEstoque'
import { Aparencia, AvisosCelular, ValorPatrimonio } from './Ajustes'
import { Seguranca } from './Seguranca'
import { supabase } from '../lib/supabase'
import { LIMITE_PATRIMONIO } from '../lib/equipamentos'
import { categoriaDoKit, podeEquipamento } from '../lib/permissoes'

const Ministerios = lazy(() => import('./Ministerios').then(m => ({ default: m.Ministerios })))
const LeitorJanela = lazy(() => import('./LeitorJanela'))
const Etiquetas = lazy(() => import('./Etiquetas').then(m => ({ default: m.Etiquetas })))
const Inventarios = lazy(() => import('./Inventario').then(m => ({ default: m.Inventarios })))
const Orcamentos = lazy(() => import('./Orcamentos').then(m => ({ default: m.Orcamentos })))
const Relatorios = lazy(() => import('./Relatorios').then(m => ({ default: m.Relatorios })))
const Emprestimos = lazy(() => import('./Emprestimos').then(m => ({ default: m.Emprestimos })))
const Completar = lazy(() => import('./Completar').then(m => ({ default: m.Completar })))
const Importar = lazy(() => import('./Importar').then(m => ({ default: m.Importar })))
const Escalas = lazy(() => import('./Escalas').then(m => ({ default: m.Escalas })))
const Rotinas = lazy(() => import('./Rotinas').then(m => ({ default: m.Rotinas })))
const Caixa = lazy(() => import('./Caixa').then(m => ({ default: m.Caixa })))
const AgendaTela = lazy(() => import('./Reservas').then(m => ({ default: m.Agenda })))

type Rota = 'inicio' | 'estoque' | 'escanear' | 'etiquetas' | 'inventario' | 'agenda' | 'emprestimos' | 'relatorios' | 'membros' | 'importar' | 'orcamentos' | 'completar' | 'ministerios' | 'escalas' | 'rotinas' | 'caixa' | 'locais' | 'mais'

const ROTAS: { id: Rota; rotulo: string; barra: boolean }[] = [
  { id: 'inicio', rotulo: 'Início', barra: true },
  { id: 'estoque', rotulo: 'Estoque', barra: true },
  { id: 'escanear', rotulo: 'Escanear', barra: true },
  { id: 'membros', rotulo: 'Ministério', barra: true },
  { id: 'ministerios', rotulo: 'Ministérios', barra: false },
  { id: 'escalas', rotulo: 'Escalas', barra: false },
  { id: 'rotinas', rotulo: 'Rotinas', barra: false },
  { id: 'caixa', rotulo: 'Caixa', barra: false },
  { id: 'orcamentos', rotulo: 'Orçamentos', barra: false },
  { id: 'etiquetas', rotulo: 'Etiquetas QR', barra: false },
  { id: 'inventario', rotulo: 'Inventário', barra: false },
  { id: 'agenda', rotulo: 'Reservas', barra: false },
  { id: 'emprestimos', rotulo: 'Empréstimos', barra: false },
  { id: 'relatorios', rotulo: 'Relatórios', barra: false },
  { id: 'completar', rotulo: 'Completar cadastro', barra: false },
  { id: 'importar', rotulo: 'Importar planilha', barra: false },
  { id: 'locais', rotulo: 'Locais', barra: false },
  { id: 'mais', rotulo: 'Mais', barra: true },
]

/** No computador: as áreas do menu; as telas de cada uma viram abas no topo. */
const AREAS: { titulo: string; icone: NomeIcone; rotas: Rota[] }[] = [
  { titulo: 'Hoje', icone: 'inicio', rotas: ['inicio'] },
  { titulo: 'Agenda', icone: 'escalas', rotas: ['escalas', 'rotinas'] },
  { titulo: 'Pessoas', icone: 'membros', rotas: ['membros', 'ministerios'] },
  { titulo: 'Patrimônio', icone: 'estoque', rotas: ['estoque', 'emprestimos'] },
  { titulo: 'Caixa', icone: 'caixa', rotas: ['caixa', 'orcamentos', 'relatorios'] },
]
/** Telas que pertencem a uma área sem ter aba própria. */
const DENTRO_DE: Partial<Record<Rota, Rota>> = { agenda: 'emprestimos', inventario: 'estoque', etiquetas: 'estoque', completar: 'estoque', importar: 'estoque', locais: 'estoque' }
const ABA: Partial<Record<Rota, string>> = { estoque: 'Itens', emprestimos: 'Reservas e empréstimos', ministerios: 'Todos os ministérios' }

/** Pastas do "Mais" no celular. */

/** Telas da pasta "Ministério". No celular, são escolhidas pelo botão no canto direito. */
const ROTAS_MINISTERIO: Rota[] = ['membros', 'escalas', 'rotinas', 'ministerios']
/** Telas da pasta "Dinheiro". */
const ROTAS_DINHEIRO: Rota[] = ['caixa', 'orcamentos']
const PASTAS: { titulo: string; icone: NomeIcone; rotas: Rota[] }[] = [
  // "agenda" é a outra metade de "Reservas e empréstimos"
  { titulo: 'Estoque', icone: 'estoque', rotas: ['estoque', 'emprestimos'] },
  { titulo: 'Ministério', icone: 'membros', rotas: ['membros', 'escalas', 'rotinas', 'ministerios'] },
  { titulo: 'Dinheiro', icone: 'orcamentos', rotas: ['caixa', 'orcamentos'] },
  { titulo: 'Análises', icone: 'relatorios', rotas: ['relatorios'] },
]

const ORDEM: Rota[] = ['ministerios', 'inicio', 'estoque', 'escanear', 'membros', 'escalas', 'rotinas', 'caixa', 'orcamentos', 'emprestimos', 'agenda', 'inventario', 'etiquetas', 'relatorios', 'importar', 'completar', 'locais', 'mais']
const nivel = (r: Rota, v: Vista) => ORDEM.indexOf(r) * 10 + (r !== 'estoque' || v.t === 'lista' ? 0 : v.t === 'detalhe' ? 1 : 2)

interface Pacote { equipamentos: Equipamento[]; membros: Membro[]; emprestimos: Emprestimo[]; reservas: Reserva[] }

/** Código vindo do link da etiqueta (?e= ou ?patrimonio=), lido uma vez ao abrir o app. */
function codigoDoLink(sigla: string): string | null {
  return lerEtiqueta(window.location.href, { appUrl: APP_URL, siglaPadrao: sigla })
}

export function Shell({ vinculos, aoMudar }: { vinculos: Vinculo[]; aoMudar: () => Promise<void> }) {
  const pastor = !!vinculos[0].pastor
  const [ficha, setFicha] = useState('')   // pessoa escolhida na lista de todos os ministérios
  const computador = useComputador()
  const [rota, setRota] = useState<Rota>(() => (pastor && !new URLSearchParams(window.location.search).size ? 'ministerios' : 'inicio'))
  const [vista, setVista] = useState<Vista>({ t: 'lista' })
  /** O que a busca pediu para abrir em Membros ou Escalas. */
  const [alvo, setAlvo] = useState<{ tipo: string; id: string; n: number } | null>(null)
  // Abre no último ministério usado; na primeira vez, naquele em que a pessoa é membro.
  const [atualId, setAtualId] = useState(() => lerCopia<string>('ministerio-atual')?.dados
    ?? (vinculos.find(v => v.membroId) ?? vinculos[0]).ministerio.id)
  const atual = vinculos.find(v => v.ministerio.id === atualId) ?? vinculos[0]
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([])
  const [membros, setMembros] = useState<Membro[]>([])
  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([])
  const [reservas, setReservas] = useState<Reserva[]>([])
  const [carregado, setCarregado] = useState(false)
  const [limite, setLimite] = useState(() => lerCopia<number>('limite')?.dados ?? LIMITE_PATRIMONIO)
  // Sem a atualização do banco a tabela não existe e vale o padrão.
  const carregarLimite = useCallback(async () => {
    const r = await supabase?.from('ajustes').select('limite_patrimonio_centavos').maybeSingle()
    const v = (r?.data as { limite_patrimonio_centavos?: number } | null)?.limite_patrimonio_centavos
    if (v) { setLimite(v); salvarCopia('limite', v) }
  }, [])
  useEffect(() => { void carregarLimite() }, [carregarLimite])
  useEffect(() => ligarSozinho(), [])   // avisos no celular ligados por padrão
  const [verSenha, setVerSenha] = useState(false)
  const [offlineDesde, setOfflineDesde] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const pendente = useRef<string | null>(codigoDoLink(vinculos[0].ministerio.sigla))
  const offline = offlineDesde !== null
  const instalar = useInstalar()
  const podeEditar = atual.papel !== 'leitor' && !offline
  const [tesoureiros, setTesoureiros] = useState<Tesoureiro[]>([])
  // Sem a atualização no banco, a consulta falha e ninguém é tesoureiro.
  const carregarTesoureiros = useCallback(async () => {
    const r = await supabase?.rpc('tesoureiros')
    if (r && Array.isArray(r.data)) setTesoureiros(r.data as Tesoureiro[])
  }, [])
  useEffect(() => { void carregarTesoureiros() }, [carregarTesoureiros, atual.ministerio.id])
  const veCaixa = atual.papel !== 'leitor' || tesoureiros.some(t => t.eu && (t.geral || t.membro_id === atual.membroId))

  const aplicar = useCallback((p: Pacote) => { setEquipamentos(p.equipamentos); setMembros(p.membros); setEmprestimos(p.emprestimos); setReservas(p.reservas) }, [])

  const recarregar = useCallback(async () => {
    const m = atual.ministerio.id
    try {
      // Os itens principais são obrigatórios; empréstimos e reservas não derrubam o app se o banco ainda não tiver essas tabelas.
      const [equipamentos, membros, emprestimos, reservas] = await Promise.all([
        carregarEquipamentos(m), carregarMembros(m), carregarEmprestimos(m).catch(() => []), carregarReservas(m).catch(() => []),
      ])
      const pacote = { equipamentos, membros, emprestimos, reservas }
      notarNovos(m, equipamentos.map(e => e.id))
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


  const ctx: Contexto = useMemo(() => {
    const perm = offline ? [] : membros.find(m => m.id === atual.membroId)?.permissoes ?? []
    return {
      limite, vinculo: atual, tesoureiros, carregarTesoureiros, outrosQueLidero: vinculos.filter(v => v.papel !== 'leitor' && v.ministerio.id !== atual.ministerio.id), equipamentos, membros, emprestimos, reservas, offline, recarregar, podeEditar, ehAdmin: (atual.papel === 'admin' || atual.papel === 'editor') && !offline, ehLider: atual.papel !== 'leitor' && !offline,
      podeItem: e => podeEditar || podeEquipamento(perm, categoriaDoKit(e, equipamentos)),
      algumEquip: podeEditar || perm.some(p => p.startsWith('equip:')),
      podeOrcar: podeEditar || perm.includes('orcamentos'),
      podeEscalar: podeEditar || perm.includes('escalas'),
    }
  }, [atual, vinculos, equipamentos, membros, emprestimos, reservas, offline, recarregar, podeEditar, limite])

  const [dir, setDir] = useState<'frente' | 'volta'>('frente')
  const posicao = useRef({ rota, vista })
  const peloVoltar = useRef(false)

  const mostrar = useCallback((r: Rota, v: Vista) => {
    setDir(nivel(r, v) >= nivel(posicao.current.rota, posicao.current.vista) ? 'frente' : 'volta')
    if (r !== 'membros' && r !== 'escalas') setAlvo(null)
    setRota(r); setVista(v); setAviso('')
    window.scrollTo(0, 0) // tela nova começa do topo
  }, [])
  const navegar = useCallback((r: Rota, v: Vista) => { void podeSair().then(sim => { if (sim) mostrar(r, v) }) }, [mostrar])
  const [leitor, setLeitor] = useState(false)
  const leitorAberto = useRef(false)
  useEffect(() => { leitorAberto.current = leitor }, [leitor])
  const ir = useCallback((r: Rota) => { if (r === 'escanear') setLeitor(true); else navegar(r, r === 'estoque' ? { t: 'lista' } : posicao.current.vista) }, [navegar])
  const abrir = useCallback((v: Vista) => navegar('estoque', v), [navegar])

  // Histórico do navegador: o "voltar" do Android volta uma tela em vez de sair do app.
  useEffect(() => {
    const antes = posicao.current
    posicao.current = { rota, vista }
    const veioDoVoltar = peloVoltar.current
    peloVoltar.current = false
    if (!history.state?.p) return history.replaceState({ p: { rota, vista } }, '')
    if (veioDoVoltar || JSON.stringify(antes) === JSON.stringify({ rota, vista })) return
    const saiuDoFormulario = antes.rota === 'estoque' && antes.vista.t === 'form'
    const n = (history.state?.n as number | undefined) ?? 0
    history[saiuDoFormulario ? 'replaceState' : 'pushState']({ p: { rota, vista }, n: saiuDoFormulario ? n : n + 1 }, '')
  }, [rota, vista])
  useEffect(() => {
    const voltar = (e: PopStateEvent) => {
      const p = e.state?.p as { rota: Rota; vista: Vista } | undefined
      if (!p) return
      // "Voltar" com o leitor aberto só fecha o leitor.
      if (leitorAberto.current) { setLeitor(false); return history.pushState({ p: posicao.current }, '') }
      const tinha = temDigitado()
      void podeSair().then(sim => {
        if (!sim) return history.pushState({ p: posicao.current }, '')
        peloVoltar.current = true
        mostrar(p.rota, p.vista)
        if (tinha) history.replaceState({ p }, '')
      })
    }
    addEventListener('popstate', voltar)
    return () => removeEventListener('popstate', voltar)
  }, [mostrar])

  // Seta de voltar: fecha a parte aberta da tela ou volta à tela anterior.
  const voltarTela = () => {
    const interno = [...document.querySelectorAll<HTMLButtonElement>('.tela button')].find(x => x.textContent?.startsWith('←'))
    if (interno) return interno.click()
    if ((history.state?.n as number | undefined)) history.back()
    else ir('inicio')
  }

  const seta = rota !== 'inicio' && <button className="voltar-tela no-print" aria-label="Voltar para a tela anterior" title="Voltar" onClick={voltarTela}>←</button>

  const abrirCodigo = useCallback((codigo: string) => {
    const e = equipamentos.find(x => x.codigo === codigo)
    if (e) return abrir({ t: 'detalhe', id: e.id, lido: true })
    if (ctx.algumEquip) return abrir({ t: 'form', codigo })
    setRota('inicio')
    setAviso(`A etiqueta ${codigo} ainda não está cadastrada.`)
  }, [equipamentos, ctx.algumEquip, abrir])

  // Link de etiqueta: abre o equipamento assim que o estoque carregou.
  useEffect(() => {
    if (!carregado || !pendente.current) return
    const codigo = pendente.current
    pendente.current = null
    window.history.replaceState(null, '', window.location.pathname)
    abrirCodigo(codigo)
  }, [carregado, abrirCodigo])

  const trocar = (id: string) => { salvarCopia('ministerio-atual', id); if (id !== atual.ministerio.id) { setAtualId(id); setCarregado(false); setVista({ t: 'lista' }) } }
  const cargo = atual.pastor ? CARGO_GERAL[atual.cargoGeral ?? 'pastor'] : PAPEL[atual.papel]
  const eu = membros.find(m => m.id === atual.membroId)
  const inicial = (eu?.nome ?? atual.ministerio.nome).charAt(0).toUpperCase()
  const titulo = ROTAS.find(r => r.id === rota)?.rotulo ?? ''
  // O topo segue a aba: nas telas de itens oferece equipamento; nas outras, o que a própria tela cria.
  const telaDeItens = !['membros', 'ministerios', 'escalas', 'rotinas', 'caixa', 'orcamentos', 'mais'].includes(rota)
  const noBarra = ['inicio', 'estoque', 'escanear', 'membros', 'mais']
  const rotulo = (id: Rota) => ROTAS.find(r => r.id === id)!.rotulo
  const permitidas = (ids: Rota[]) => ids.filter(id => (id !== 'importar' || ctx.ehAdmin) && (id !== 'ministerios' || pastor) && (id !== 'caixa' || veCaixa))
  const marcada = (id: Rota) => rota === id || (id === 'estoque' && ROTAS_ESTOQUE.includes(rota as AbaEstoque))
  return (
    <div className="shell">
      <nav className="lateral" aria-label="Navegação principal">
        <strong className="marca"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={28} height={28} />Ministérios</strong>
        <div className="usuario">
          <span className="avatar" aria-hidden="true">{inicial}</span>
          <span><strong>{eu?.nome ?? 'Você'}</strong><small>{cargo}</small></span>
          <button aria-label="Sair" title="Sair" onClick={() => void sair()}><Icone nome="sair" tamanho={18} /></button>
        </div>
        {vinculos.length > 1 ? (
          <Seletor aria-label="Ministério" value={atual.ministerio.id} onChange={e => trocar(e.target.value)}>
            {vinculos.map(v => <option key={v.ministerio.id} value={v.ministerio.id}>{v.ministerio.nome}</option>)}
          </Seletor>
        ) : <span className="muted">{atual.ministerio.nome}</span>}
        <div className="grupo">{AREAS.map(a => {
          const rotas = permitidas(a.rotas)
          return (
            <button key={a.titulo} aria-current={a.rotas.includes(DENTRO_DE[rota] ?? rota) ? 'page' : undefined} onClick={() => ir(rotas[0])}>
              <Icone nome={a.icone} tamanho={19} />{a.titulo}
            </button>
          )
        })}</div>
        {!offline && <Escalados ctx={ctx} />}
        <div className="rodape">
          <button aria-current={rota === 'mais' ? 'page' : undefined} onClick={() => ir('mais')}><Icone nome="mais" tamanho={19} />Ajustes</button>
        </div>
      </nav>

      <main className="conteudo" data-rota={rota}>
        {!computador && seta}
        <div className="topo no-print">
          {computador && seta}
          <div className="cabeca">
            <div><small>Ministério · {cargo}</small><strong>{atual.ministerio.nome}</strong></div>
            <span className="avatar" aria-hidden="true">{inicial}</span>
          </div>
          {telaDeItens && <BuscaGlobal itens={equipamentos} membros={membros} ministerioId={atual.ministerio.id} aoEscolher={a => {
            if (a.tipo === 'item') return abrir({ t: 'detalhe', id: a.id })
            setAlvo(x => ({ tipo: a.tipo, id: a.id, n: (x?.n ?? 0) + 1 }))
            ir(a.tipo === 'pessoa' ? 'membros' : 'escalas')
          }} />}
          <div id="topo-busca" className="topo-busca" />
          <div className="topo-acoes">
            <button className="btn btn-sec" aria-label="Alternar tema claro/escuro" title="Tema claro/escuro" onClick={ev => trocarTema({ x: ev.clientX, y: ev.clientY })}><Icone nome="tema" tamanho={18} /></button>
            {telaDeItens && <button className="btn btn-sec ler-qr" onClick={() => setLeitor(true)}><Icone nome="escanear" tamanho={18} />Ler QR</button>}
            {telaDeItens && ctx.algumEquip && <button className="btn" onClick={() => abrir({ t: 'form' })}><Icone nome="mais_item" tamanho={18} />Novo equipamento</button>}
            <div id="topo-acao" className="topo-acao" />
          </div>
        </div>
        {pastor && rota === 'inicio' && <button className="link voltar-ministerios" onClick={() => ir('ministerios')}>‹ Todos os ministérios</button>}
        {offline && <p className="aviso no-print" role="status">Sem conexão: mostrando a cópia de {new Date(offlineDesde!).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Só consulta; para alterar, volte a ficar online.</p>}
        {erro && <p className="erro" role="alert">{erro} <button className="link" onClick={() => void recarregar()}>Tentar de novo</button></p>}
        {aviso && <p className="erro" role="alert">{aviso}</p>}
        {!carregado && !erro && <div className="esqueleto" role="status"><span className="so-leitor">Carregando estoque…</span><i /><i /><i /></div>}
        {computador && (() => {
          const aqui = DENTRO_DE[rota] ?? rota
          const rotas = permitidas(AREAS.find(a => a.rotas.includes(aqui))?.rotas ?? [])
          return rotas.length > 1 && <nav className="abas-area no-print" aria-label="Telas desta área">
            {rotas.map(id => <button key={id} type="button" className="chip" aria-pressed={aqui === id} onClick={() => ir(id)}>{ABA[id] ?? rotulo(id)}</button>)}
          </nav>
        })()}
        <div className="tela" data-dir={dir} key={rota === 'estoque' ? `estoque-${vista.t}` : rota}>
        {ROTAS_ESTOQUE.includes(rota as AbaEstoque) && (rota !== 'estoque' || vista.t === 'lista') && <AbasEstoque rota={rota} ir={ir} podeImportar={ctx.ehAdmin} soFerramentas={computador} />}
        {!computador && ROTAS_MINISTERIO.includes(rota) && <MenuSecao nome="Menu do ministério" rota={rota} ir={ir}
          opcoes={permitidas(ROTAS_MINISTERIO).map(id => ({ id, rotulo: id === 'membros' ? 'Membros' : id === 'ministerios' ? 'Todos os ministérios' : rotulo(id) }))} />}
        {!computador && ROTAS_DINHEIRO.includes(rota) && <MenuSecao nome="Menu do dinheiro" rota={rota} ir={ir}
          opcoes={permitidas(ROTAS_DINHEIRO).map(id => ({ id, rotulo: rotulo(id) }))} />}
        {rota === 'inicio' && carregado && <Inicio ctx={ctx} abrir={abrir} ir={ir} veCaixa={veCaixa} />}
        {rota === 'estoque' && <Estoque ctx={ctx} vista={vista} setVista={abrir} />}
        {rota === 'completar' && <Completar ctx={ctx} abrir={abrir} />}
        {rota === 'membros' && <Membros key={`m${alvo?.n ?? 0}`} alvo={alvo?.tipo === 'pessoa' ? alvo.id : undefined} ctx={ctx} abrir={abrir} geral={pastor ? { vinculos, abrirMinisterio: (id, membroId) => { setFicha(membroId); trocar(id) }, ficha, fichaAberta: () => setFicha('') } : undefined} />}
        {rota === 'locais' && <Locais ctx={ctx} />}
        <Suspense fallback={<p className="muted" role="status">Carregando…</p>}>
          {rota === 'ministerios' && pastor && <Ministerios vinculos={vinculos} meuNome={eu?.nome ?? 'Pastor'} aoMudar={aoMudar} abrir={id => { trocar(id); mostrar('inicio', { t: 'lista' }) }} />}
          {rota === 'etiquetas' && <Etiquetas ctx={ctx} />}
          {rota === 'inventario' && !offline && <Inventarios ctx={ctx} />}
          {rota === 'agenda' && <AgendaTela ctx={ctx} abrir={abrir} />}
          {rota === 'emprestimos' && !offline && <Emprestimos ctx={ctx} />}
          {rota === 'relatorios' && <Relatorios ctx={ctx} abrir={abrir} />}
          {rota === 'escalas' && !offline && <Escalas key={`e${alvo?.n ?? 0}`} alvo={alvo?.tipo === 'evento' ? alvo.id : undefined} ctx={ctx} />}
          {rota === 'rotinas' && !offline && <Rotinas key={atual.ministerio.id} ctx={ctx} veCaixa={veCaixa} />}
          {rota === 'caixa' && !offline && veCaixa && <Caixa key={atual.ministerio.id} ctx={ctx} verOrcamentos={() => ir('orcamentos')} />}
          {rota === 'orcamentos' && !offline && <Orcamentos ctx={ctx} abrir={abrir} />}
          {rota === 'importar' && !offline && <Importar ctx={ctx} pastor={pastor} meuNome={eu?.nome ?? 'Pastor'} aoMudar={aoMudar} />}
          {['inventario', 'emprestimos', 'orcamentos', 'importar', 'escalas', 'rotinas', 'caixa'].includes(rota) && offline && <><h1>{titulo}</h1><div className="card"><p>Esta área precisa de conexão.</p></div></>}
        </Suspense>
        {rota === 'mais' && (
          <>
          <div className="ajustes">
            <h1>{computador ? 'Ajustes' : 'Mais'}</h1>
            <section className="card perfil" aria-label="Seu perfil">
              <span className="avatar" aria-hidden="true">{inicial}</span>
              <div><strong>{eu?.nome ?? 'Você'}</strong><span>{cargo} · {atual.ministerio.nome}</span></div>
            </section>
            {!computador && PASTAS.filter(p => p.titulo !== 'Estoque' && p.titulo !== 'Ministério' && permitidas(p.rotas).some(id => !noBarra.includes(id))).map(p => (
              <section key={p.titulo} aria-label={p.titulo}>
                <h2 className="secao-titulo menu-grupo">{p.titulo}</h2>
                <ul className="menu-blocos">{permitidas(p.rotas).filter(id => !noBarra.includes(id)).map(id => <li key={id}><button className="linha" onClick={() => ir(id)}>
                  <span className="icone-caixa"><Icone nome={id as NomeIcone} /></span><strong>{rotulo(id)}</strong></button></li>)}</ul>
              </section>
            ))}
            <h2 className="secao-titulo menu-grupo">Aparência</h2>
            <Aparencia />
            <h2 className="secao-titulo menu-grupo">Avisos no celular</h2>
            <AvisosCelular />
            {pastor && !offline && <>
              <h2 className="secao-titulo menu-grupo">Valor do patrimônio</h2>
              <ValorPatrimonio key={limite} limite={limite} aoSalvar={carregarLimite} />
            </>}
            {!offline && (pastor || atual.papel !== 'leitor') && <Seguranca geral={!!pastor} abrirMinisterios={() => ir('ministerios')} />}
            <h2 className="secao-titulo menu-grupo">Minha conta</h2>
            <button className="btn btn-sec" aria-expanded={verSenha} onClick={() => setVerSenha(v => !v)}>Trocar senha</button>
            {verSenha && <Senha />}
            <ul className="lista">
              {instalar && <li><button className="linha" onClick={instalar}><span className="icone-caixa"><Icone nome="importar" /></span><strong>Instalar o app neste aparelho</strong></button></li>}
              <li><button className="linha" onClick={() => void sair()}><span className="icone-caixa"><Icone nome="sair" /></span><strong>Sair</strong></button></li>
              <li className="rodape-info">{offline ? 'Sem conexão: mostrando a cópia do aparelho' : 'Salvo na nuvem'} · versão {__VERSAO__}</li>
            </ul>
          </div>
          </>
        )}
        </div>
      </main>
      {leitor && <Suspense fallback={null}><LeitorJanela siglaPadrao={atual.ministerio.sigla} fechar={() => setLeitor(false)} aoLer={c => { setLeitor(false); abrirCodigo(c) }} /></Suspense>}
      <nav className="barra no-print" aria-label="Navegação principal">
        <Marca />
        {ROTAS.filter(r => r.barra).map(r => (
          <button key={r.id} className={r.id === 'escanear' ? 'fab' : undefined} aria-label={r.rotulo}
            aria-current={marcada(r.id) || (r.id === 'membros' && ROTAS_MINISTERIO.includes(rota)) ? 'page' : undefined} onClick={() => ir(r.id)}>
            <Icone nome={r.id as NomeIcone} tamanho={r.id === 'escanear' ? 28 : 22} />{r.id !== 'escanear' && r.rotulo}
          </button>
        ))}
      </nav>
    </div>
  )
}
