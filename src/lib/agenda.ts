/** Cultos fixos da igreja e os postos de cada ministério. */
export interface Fixo { nome: string; inicio: Date }
export interface Posto { nome: string; vagas: number | null }

const DOMINGOS = ['Missões', 'Família', 'Santa Ceia', 'Juventude ou Celebração', 'Culto Especial']

function cultoDoDia(d: Date): Fixo | null {
  const em = (nome: string, h: number, min: number) => ({ nome, inicio: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, min) })
  if (d.getDay() === 0) return em(DOMINGOS[Math.ceil(d.getDate() / 7) - 1], 18, 0)
  if (d.getDay() === 1) return em('Oração', 19, 30)
  if (d.getDay() === 4) return em('Culto de Ensino', 19, 30)
  return null
}

/** Os cultos de hoje até daqui a `dias` dias. */
export function cultosFixos(agora = new Date(), dias = 28): Fixo[] {
  return Array.from({ length: dias }, (_, i) => cultoDoDia(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i))).filter(c => c !== null)
}

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const livres = (...nomes: string[]) => nomes.map(nome => ({ nome, vagas: null }))

/** Postos que a escala já abre, conforme o ministério, o evento e o dia. Sem modelo, a escala é por função. */
export function postosDe(ministerio: string, evento: string, inicio: string): Posto[] {
  const m = simples(ministerio), d = inicio ? new Date(inicio) : null
  if (m.includes('obreiro')) return d?.getDay() === 1 ? [{ nome: 'Portaria', vagas: 1 }] : livres('Portaria frente', 'Portaria lateral', 'Recolhimento de dízimo')
  if (/juventude|jovens|adolescente/.test(m)) {
    const quartoDomingo = d?.getDay() === 0 && Math.ceil(d.getDate() / 7) === 4
    return quartoDomingo || simples(evento).includes('juventude')
      ? [{ nome: '1ª Saudação', vagas: 1 }, { nome: '2ª Saudação', vagas: 1 }, { nome: 'Dízimos', vagas: 4 }, { nome: 'Recepção', vagas: 6 }, { nome: 'Venda', vagas: 6 }, { nome: 'Organização da igreja', vagas: 4 }]
      : []
  }
  if (m.includes('midia')) return livres('Projeção', 'Câmera', 'Som', 'Transmissão')
  if (/zeladoria|limpeza/.test(m)) return livres('Templo', 'Banheiros', 'Cozinha')
  return []
}
