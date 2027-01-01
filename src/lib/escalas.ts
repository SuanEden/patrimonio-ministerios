import type { Posto } from './agenda'
import type { DadosLista } from './lista'

export interface Escalado { id?: string; membro_id: string; funcao: string; resposta?: 'vai' | 'nao' | null }
export interface Evento extends Omit<DadosLista, 'nome' | 'inicio' | 'recado'> { id: string; nome: string; inicio: string; recado: string | null; chegada?: string | null; escalas: Escalado[] }

export const TIPOS_EVENTO = ['Culto domingo', 'Culto jovem', 'Ensaio', 'Outro']

export const diaHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/\./g, '')
const mesmoDia = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString()

/** Eventos de hoje em diante, do mais próximo ao mais distante. */
export function proximos(eventos: Evento[], agora = new Date()): Evento[] {
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime()
  return eventos.filter(e => new Date(e.inicio).getTime() >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))
}

export const meus = (eventos: Evento[], membroId: string) => eventos.filter(e => e.escalas.some(s => s.membro_id === membroId))

/** Quantos eventos cada pessoa serviu no período (só os que já aconteceram) e há quantos dias foi a última vez. */
export function participacao(eventos: Evento[], membros: string[], dias: number, agora = new Date()) {
  const passados = eventos.filter(e => new Date(e.inicio) <= agora)
  const desde = agora.getTime() - dias * 864e5
  const noPeriodo = passados.filter(e => new Date(e.inicio).getTime() >= desde)
  const linhas = membros.map(id => {
    const ultima = meus(passados, id).map(e => new Date(e.inicio).getTime()).sort((a, b) => b - a)[0]
    return { membro_id: id, vezes: meus(noPeriodo, id).length, diasSem: ultima === undefined ? null : Math.floor((agora.getTime() - ultima) / 864e5) }
  }).sort((a, b) => b.vezes - a.vezes)
  return { eventos: noPeriodo.length, linhas, semServir: linhas.filter(l => l.vezes === 0).length }
}

/** Aviso sobre a pessoa na hora de escalar. */
export function sobre(eventos: Evento[], membroId: string, inicio: string, ignorar?: string): string {
  const outro = eventos.find(e => e.id !== ignorar && mesmoDia(e.inicio, inicio) && e.escalas.some(s => s.membro_id === membroId))
  if (outro) return `já está em ${outro.nome} neste dia`
  const vezes = meus(eventos.filter(e => e.id !== ignorar && Math.abs(new Date(e.inicio).getTime() - new Date(inicio).getTime()) <= 30 * 864e5), membroId).length
  return vezes === 0 ? 'sem escala nos últimos 30 dias' : `${vezes}× em 30 dias`
}

/** Postos do modelo primeiro; depois, qualquer outra função que já esteja na escala. */
export function postosDaEscala(modelo: Posto[], escalas: Escalado[]): Posto[] {
  const outros = [...new Set(escalas.map(s => s.funcao))].filter(f => !modelo.some(p => p.nome === f))
  return [...modelo, ...outros.map(nome => ({ nome, vagas: null }))]
}

/** Mensagem no formato do WhatsApp. Posto com vagas mostra os números que faltam preencher. */
export function mensagemEscala(e: Evento, nomes: Map<string, string>, ministerio: string, modelo: Posto[] = []): string {
  const d = new Date(e.inicio)
  const linhas = [`*${e.nome.toUpperCase()}*`, `📅 *${d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}* às *${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}*`, ministerio]
  for (const p of postosDaEscala(modelo, e.escalas)) {
    const gente = e.escalas.filter(s => s.funcao === p.nome).map(s => nomes.get(s.membro_id) ?? 'Alguém')
    linhas.push('', `*${p.nome}*`)
    if (e.chegada && p.nome === 'Organização da igreja') linhas.push(`⚠️ _${e.chegada}_`)
    for (let i = 0; i < Math.max(gente.length, p.vagas ?? 0); i++) linhas.push(`${i + 1}- ${gente[i] ?? ''}`)
  }
  if (e.recado) linhas.push('', e.recado)
  return linhas.join('\n')
}
