/** Lista de nomes de um evento e a mensagem dela para o WhatsApp. */
export interface Nome { id: string; tipo: 'lista' | 'convidado'; nome: string; instrumento: string | null; telefone: string | null; estado: 'ok' | 'aguardando'; pago: boolean; pedido_por: string | null; criado_em: string; saiu_em: string | null }
export interface DadosLista { nome: string; inicio: string; local?: string | null; endereco?: string | null; saida?: string | null; abertura?: string | null; retorno?: string | null; valor_centavos?: number | null; vagas?: number | null; turma?: string | null; recado?: string | null; enviado_em?: string | null }

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Um nome por linha; tira a numeração que veio junto ("1- ", "2.", "3)") e as linhas vazias. */
export const separarNomes = (texto: string) => texto.split('\n').map(l => l.replace(/^\s*\d{1,3}\s*[-–.)ªº]*\s*/, '').trim().slice(0, 80)).filter(Boolean)

export const repetidos = (nomes: string[]) => { const v = nomes.map(simples); return new Set(v.filter((n, i) => v.indexOf(n) !== i)) }
export const ehRepetido = (nome: string, conjunto: Set<string>) => conjunto.has(simples(nome))

/** Quem está na lista, quem ficou na espera e o que mudou desde o último envio. */
export function situacao(nomes: Nome[], vagas?: number | null, enviadoEm?: string | null) {
  const presentes = nomes.filter(n => !n.saiu_em && n.estado === 'ok').sort((a, b) => a.criado_em.localeCompare(b.criado_em))
  const depois = (t: string) => !!enviadoEm && Date.parse(t) > Date.parse(enviadoEm)
  return {
    dentro: vagas ? presentes.slice(0, vagas) : presentes,
    espera: vagas ? presentes.slice(vagas) : [],
    entraram: presentes.filter(n => depois(n.criado_em)),
    sairam: nomes.filter(n => n.saiu_em && depois(n.saiu_em)),
  }
}

export function mensagemLista(e: DadosLista, nomes: Nome[]): string {
  const d = new Date(e.inicio)
  const { dentro, espera } = situacao(nomes, e.vagas)
  const linhas = [`🔥 *${e.nome.toUpperCase()}* 🔥`, '', `📅 *${d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}*`]
  if (!e.saida) linhas.push(`⏰ *${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}*`)
  if (e.turma) linhas.push(`👥 ${e.turma}`)
  if (e.local) linhas.push(`📍 *${e.local}*`)
  if (e.endereco) linhas.push(`🗺️ ${e.endereco}`, `https://maps.google.com/?q=${encodeURIComponent(e.endereco)}`)
  if (e.saida) linhas.push(`🚌 Saída da igreja: *${e.saida}*`)
  if (e.abertura) linhas.push(`🚪 Abertura dos portões: ${e.abertura}`)
  if (e.retorno) linhas.push(`🏠 Previsão de retorno: ${e.retorno}`)
  if (e.valor_centavos) linhas.push(`💰 Valor: *${(e.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}*`)
  if (e.recado) linhas.push('', `_${e.recado}_`)
  linhas.push('', e.vagas ? `📝 *Lista (${dentro.length} de ${e.vagas})*` : '📝 *Lista*')
  for (let i = 0; i < Math.max(dentro.length, e.vagas ?? 0); i++) linhas.push(`${i + 1}- ${dentro[i]?.nome ?? ''}`)
  if (espera.length) linhas.push('', '⏳ *Lista de espera*', ...espera.map((n, i) => `${i + 1}- ${n.nome}`))
  return linhas.join('\n')
}

/** Link da conversa no WhatsApp (assume Brasil quando vem só com DDD). */
export const linkConversa = (telefone: string) => { const n = telefone.replace(/\D/g, ''); return `https://wa.me/${n.length === 10 || n.length === 11 ? '55' + n : n}` }
