import { MenuSecao, type OpcaoMenu } from './MenuSecao'

export type AbaEstoque = 'estoque' | 'emprestimos' | 'agenda' | 'inventario' | 'etiquetas' | 'completar' | 'importar' | 'locais'
export const ROTAS_ESTOQUE: AbaEstoque[] = ['estoque', 'emprestimos', 'agenda', 'inventario', 'etiquetas', 'completar', 'importar', 'locais']

const ABAS: OpcaoMenu<AbaEstoque>[] = [
  { id: 'estoque', rotulo: 'Itens' },
  { id: 'emprestimos', rotulo: 'Reservas e empréstimos', tambem: 'agenda' },
  { id: 'locais', rotulo: 'Locais' },
  { id: 'inventario', rotulo: 'Inventário' },
  { id: 'etiquetas', rotulo: 'Etiquetas QR' },
  { id: 'completar', rotulo: 'Completar' },
  { id: 'importar', rotulo: 'Importar' },
]

/** Tudo que é sobre os equipamentos fica dentro do Estoque. */
export function AbasEstoque({ rota, ir, podeImportar, soFerramentas }: { rota: string; ir: (r: AbaEstoque) => void; podeImportar: boolean; soFerramentas?: boolean }) {
  return (
    <>
      {/* No computador, Itens e Reservas estão no menu lateral; aqui ficam as ferramentas de pouco uso. */}
      <MenuSecao nome={soFerramentas ? 'Ferramentas do estoque' : 'Menu do estoque'} rota={rota} ir={ir} semEscolha={soFerramentas ? 'Ferramentas' : undefined}
        opcoes={ABAS.filter(a => (a.id !== 'importar' || podeImportar) && !(soFerramentas && (a.id === 'estoque' || a.id === 'emprestimos')))} />
      {(rota === 'emprestimos' || rota === 'agenda') && (
        <>
          <h1 className="no-print">Reservas e empréstimos</h1>
          <div className="chips no-print" role="group" aria-label="Reservas ou empréstimos">
            <button className="chip" aria-pressed={rota === 'emprestimos'} onClick={() => ir('emprestimos')}>Empréstimos entre ministérios</button>
            <button className="chip" aria-pressed={rota === 'agenda'} onClick={() => ir('agenda')}>Reservas por data</button>
          </div>
        </>
      )}
    </>
  )
}
