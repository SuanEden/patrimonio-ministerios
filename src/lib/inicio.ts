import { cultosFixos } from './agenda'
import { proximos, type Evento } from './escalas'

/** Próximos compromissos: eventos marcados e cultos fixos que ainda não têm evento. */
export function agendaProxima(eventos: Evento[], agora = new Date(), quantos = 3) {
  const marcados = proximos(eventos, agora).map(e => ({ id: e.id, nome: e.nome, quando: new Date(e.inicio) }))
  const fixos = cultosFixos(agora).filter(c => !marcados.some(m => m.quando.getTime() === c.inicio.getTime())).map(c => ({ id: '', nome: c.nome, quando: c.inicio }))
  return [...marcados, ...fixos].filter(x => x.quando >= agora).sort((a, b) => a.quando.getTime() - b.quando.getTime()).slice(0, quantos)
}

/** Guia da primeira entrada, conforme o cargo. */
export function passos(ehLider: boolean, podeEscalar: boolean): string[] {
  if (ehLider) return ['Confira as pessoas em Ministério → Membros', 'Monte a escala do próximo culto em Escalas', 'Guarde o link do grupo do WhatsApp ao enviar a escala']
  if (podeEscalar) return ['Monte a escala do próximo culto em Escalas', 'Envie a escala para o grupo', 'Confira quem respondeu “Não posso”']
  return ['Veja em que dia você está escalado', 'Toque na escala e responda “Vou” ou “Não posso”', 'Marque as Rotinas quando fizer a conferência']
}
