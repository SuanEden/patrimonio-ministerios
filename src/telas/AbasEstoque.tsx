export type AbaEstoque = 'estoque' | 'emprestimos' | 'agenda' | 'inventario' | 'etiquetas' | 'completar' | 'importar'
export const ROTAS_ESTOQUE: AbaEstoque[] = ['estoque', 'emprestimos', 'agenda', 'inventario', 'etiquetas', 'completar', 'importar']

const ABAS: { id: AbaEstoque; rotulo: string; tambem?: AbaEstoque }[] = [
  { id: 'estoque', rotulo: 'Itens' },
  { id: 'emprestimos', rotulo: 'Reservas e empréstimos', tambem: 'agenda' },
  { id: 'inventario', rotulo: 'Inventário' },
  { id: 'etiquetas', rotulo: 'Etiquetas QR' },
  { id: 'completar', rotulo: 'Completar' },
  { id: 'importar', rotulo: 'Importar' },
]

/** Tudo que é sobre os equipamentos fica dentro do Estoque. */
export function AbasEstoque({ rota, ir, podeImportar }: { rota: string; ir: (r: AbaEstoque) => void; podeImportar: boolean }) {
  return (
    <>
      <nav className="abas-estoque no-print" aria-label="Partes do estoque">
        {ABAS.filter(a => a.id !== 'importar' || podeImportar).map(a => (
          <button key={a.id} aria-current={rota === a.id || rota === a.tambem ? 'page' : undefined} onClick={() => ir(a.id)}>{a.rotulo}</button>
        ))}
      </nav>
      {(rota === 'emprestimos' || rota === 'agenda') && (
        <div className="chips no-print" role="group" aria-label="Reservas ou empréstimos">
          <button className="chip" aria-pressed={rota === 'emprestimos'} onClick={() => ir('emprestimos')}>Empréstimos (entre ministérios)</button>
          <button className="chip" aria-pressed={rota === 'agenda'} onClick={() => ir('agenda')}>Reservas (marcar data)</button>
        </div>
      )}
    </>
  )
}
