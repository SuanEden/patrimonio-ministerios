import { MarcaIgreja } from './MarcaIgreja'

/** Faixa de abertura dos relatórios, na tela e no PDF. */
export function Capa({ titulo, ministerio }: { titulo: string; ministerio: string }) {
  return (
    <header className="capa">
      <MarcaIgreja />
      <small>Ministério {ministerio}</small>
      <h2>{titulo}</h2>
      <span>{new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
    </header>
  )
}

export const Assinaturas = ({ primeira = 'Líder do ministério' }: { primeira?: string }) => <div className="pdf-assinaturas so-papel"><span>{primeira}</span><span>Pastor</span></div>
