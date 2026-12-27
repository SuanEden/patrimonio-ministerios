import type { Equipamento } from './tipos'

/** A partir deste valor o item é patrimônio: etiqueta e foto obrigatórias. */
export const LIMITE_PATRIMONIO = 10000 // centavos

export const exigePatrimonio = (valor: number | null) => valor != null && !Number.isNaN(valor) && valor >= LIMITE_PATRIMONIO

/** Itens já cadastrados que pela regra deveriam ter etiqueta e foto. */
export const faltaPatrimoniar = (itens: Equipamento[]) =>
  itens.filter(e => e.situacao !== 'baixado' && exigePatrimonio(e.valor_centavos) && (e.tipo !== 'patrimonio' || !e.codigo || !e.foto_path))

export const NOMES_COMUNS = ['Microfone sem fio', 'Microfone com fio', 'Cabo HDMI', 'Cabo XLR', 'Cabo P10', 'Câmera', 'Caixa de som', 'Mesa de som', 'Projetor', 'Televisão', 'Notebook', 'Monitor', 'Tripé', 'Pedestal de microfone', 'Refletor', 'Controle remoto', 'Instrumento', 'Ventilador']

/** Sugestões de nome: os já usados primeiro, filtrados pelo que foi escrito. */
export function sugerirNomes(usados: string[], escrito: string, quantos = 6): string[] {
  const t = escrito.trim().toLowerCase()
  return [...new Set([...usados, ...NOMES_COMUNS])].filter(n => !t || (n.toLowerCase().includes(t) && n.toLowerCase() !== t)).slice(0, quantos)
}
