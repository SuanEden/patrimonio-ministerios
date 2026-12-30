export const NOME_IGREJA = 'Templo Central Henrique Jorge 2'

/** Logo (a chama, branca) e nome da igreja, no topo dos relatórios. */
export const MarcaIgreja = () => (
  <span className="marca-igreja"><i><img src={`${import.meta.env.BASE_URL}chama.png`} alt="" /></i><strong>{NOME_IGREJA}</strong></span>
)
