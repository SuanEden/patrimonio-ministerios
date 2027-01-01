import { NOME_IGREJA } from './MarcaIgreja'

/** Topo das folhas impressas: logo, nome da igreja, título e a data ou o período. */
export const CabecalhoFolha = ({ sub, titulo, canto }: { sub: string; titulo: string; canto: [string, string] }) => (
  <header>
    <i className="selo-logo"><img src={`${import.meta.env.BASE_URL}chama.png`} alt="" /></i>
    <div className="titulo-folha"><strong>{NOME_IGREJA}</strong><h1>{titulo}</h1><small>{sub}</small></div>
    <div className="emitido"><small>{canto[0]}</small><b>{canto[1]}</b></div>
  </header>
)

export const RodapeFolha = ({ nota }: { nota?: string }) => <p className="rodape">{nota && <>{nota} · </>}{NOME_IGREJA} · Sistema Ministérios</p>
