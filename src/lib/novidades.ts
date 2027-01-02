export interface Novidade { v: string; titulo: string; itens: [desenho: string, nome: string, texto: string][] }

/**
 * O que mudou em cada versão, a mais nova primeiro. Ao publicar algo que a pessoa vai notar,
 * acrescente um bloco novo no topo, com até três itens, falando do ministério e não de programação.
 */
export const NOVIDADES: Novidade[] = [
  { v: '6.8.0', titulo: 'Tudo mais arrumado', itens: [
    ['M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z', 'Todos os ministérios', 'No computador: cartões com o resumo ao lado, ou lista para comparar'],
    ['M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5', 'Membros', 'Cartões alinhados e ficha do lado, com menos rolagem'],
  ] },
  { v: '6.7.0', titulo: 'O caixa às claras', itens: [
    ['M3 7h17v13H3zM3 7l13-3v3M16 13.5h.01', 'Painel do Caixa', 'No computador: saldo, o que entrou e saiu e o gráfico de 6 meses'],
    ['M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', 'Extrato com detalhes', 'Escolha um lançamento e veja o comprovante ao lado'],
  ] },
  { v: '6.6.0', titulo: 'Novidade que ganha vida', itens: [
    ['M3 7.5l9-4.5 9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9', 'Patrimônio em cartões', 'No computador, veja a foto de cada item e os detalhes ao lado'],
    ['M12 3c3 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 3-7 1 2 3 3 3-4z', 'Avisos de novidade', 'Quando chegar algo novo, o app mostra com animação'],
  ] },
  { v: '6.5.0', titulo: 'Sua equipe, mais perto', itens: [
    ['M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.5-3.5 3.2-5.5 6.5-5.5s6 2 6.5 5.5M16 4.5a3.5 3.5 0 010 6.5', 'Conheça a equipe', 'Membros em cartões, com a ficha ao lado no computador'],
    ['M12 3v6M6 15v-3h12v3M4 15h4v5H4zM16 15h4v5h-4zM10 9h4', 'Quem serve onde', 'Organograma e quadros de cargos e funções'],
    ['M4 5.5h16V21H4zM4 10h16M8 3v5M16 3v5', 'O mês de uma vez', 'No computador, a Agenda vira calendário ou lista'],
  ] },
  { v: '6.2.0', titulo: 'Tudo mais perto da mão', itens: [
    ['M4 11l8-7 8 7v9h-5v-6H9v6H4z', 'Seu dia em uma tela', 'O Início mostra o que precisa de você e o próximo culto'],
    ['M7 3h10v18H7zM10 18h4', 'Cinco botões no celular', 'Hoje, Agenda, Membros, Patrimônio e Caixa'],
  ] },
  { v: '6.0.0', titulo: 'De cara nova', itens: [
    ['M12 3c3 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 3-7 1 2 3 3 3-4z', 'Visual novo', 'Cores, tela de entrada, menus e a chama da igreja como logo'],
  ] },
]

const numero = (v: string) => v.split('.').reduce((t, p) => t * 1000 + Number(p || 0), 0)

/** Separa o que a pessoa ainda não viu do que já é antigo. */
export function separarNovidades(vista: string, lista: Novidade[] = NOVIDADES) {
  return { novas: lista.filter(n => numero(n.v) > numero(vista)), antigas: lista.filter(n => numero(n.v) <= numero(vista)) }
}
