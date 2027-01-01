import { cliente } from './dados'

const TABELAS = ['ministerios', 'membros', 'pastores', 'equipamentos', 'movimentacoes', 'documentos', 'historico', 'locais', 'ajustes', 'emprestimos_ministerios', 'reservas', 'inventarios', 'inventario_itens', 'orcamentos', 'orcamento_itens', 'orcamento_membros', 'caixa_lancamentos', 'eventos', 'escalas', 'evento_nomes', 'grupos', 'registros', 'mudancas', 'pedidos_acesso'] as const

/** Lê tudo o que a conta pode ver. Fotos e documentos anexados não entram: só os registros. */
export async function juntarCopia() {
  const dados: Record<string, unknown[]> = {}
  const falharam: string[] = []
  for (const tabela of TABELAS) {
    const linhas: unknown[] = []
    for (let de = 0; ; de += 1000) {
      const { data, error } = await cliente().from(tabela).select('*').range(de, de + 999)
      if (error || !Array.isArray(data)) { falharam.push(tabela); break }
      linhas.push(...data)
      if (data.length < 1000) break
    }
    dados[tabela] = linhas
  }
  const t = await cliente().rpc('tesoureiros')
  if (Array.isArray(t.data)) dados.tesoureiros = t.data
  return { feita_em: new Date().toISOString(), falharam, dados }
}

export function baixarJson(nome: string, conteudo: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(conteudo, null, 1)], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
