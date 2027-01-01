import { describe, expect, it } from 'vitest'
import { mensagemLista, repetidos, separarNomes, situacao, type Nome } from './lista'

const n = (nome: string, hora: string, mais: Partial<Nome> = {}): Nome => ({ id: nome, tipo: 'lista', nome, instrumento: null, telefone: null, estado: 'ok', pago: false, pedido_por: null, criado_em: `2027-01-01T${hora}:00Z`, saiu_em: null, ...mais })

describe('lista do evento', () => {
  it('lê uma lista colada, sem a numeração', () => {
    expect(separarNomes('1- Ana\n2. Bia \n\n3) Caio\n23- \nDavi')).toEqual(['Ana', 'Bia', 'Caio', 'Davi'])
    expect([...repetidos(['Ana', 'bia', ' ANA '])]).toEqual(['ana'])
  })
  it('separa a espera e mostra quem entrou e saiu desde o envio', () => {
    const l = [n('Ana', '10:00'), n('Bia', '12:00'), n('Caio', '12:30'), n('Davi', '09:00', { saiu_em: '2027-01-01T13:00:00Z' })]
    const s = situacao(l, 2, '2027-01-01T11:00:00Z')
    expect([s.dentro.map(x => x.nome), s.espera.map(x => x.nome), s.entraram.map(x => x.nome), s.sairam.map(x => x.nome)]).toEqual([['Ana', 'Bia'], ['Caio'], ['Bia', 'Caio'], ['Davi']])
  })
  it('monta a mensagem só com o que foi preenchido', () => {
    const simples = mensagemLista({ nome: 'Passeio', inicio: '2027-01-09T19:00:00' }, [n('Ana', '10:00', { pago: true })])
    expect(simples).toContain('📝 *Lista*\n1- Ana')
    expect(simples).not.toMatch(/Valor|Lista \(|maps|pago/)
    const cheia = mensagemLista({ nome: 'Congresso', inicio: '2027-01-09T19:00:00', vagas: 3, valor_centavos: 1200, endereco: 'Rua Exemplo, 100', saida: '13h40' }, [n('Ana', '10:00')])
    expect(cheia).toContain('📝 *Lista (1 de 3)*\n1- Ana\n2- \n3- ')
    expect(cheia).toContain('https://maps.google.com/?q=Rua%20Exemplo%2C%20100')
    expect(cheia).toMatch(/Valor: \*R\$\s12,00\*/)
  })
})
