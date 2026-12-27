export function Abertura({ texto }: { texto: string }) {
  return (
    <main className="centro">
      <div className="abertura">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={72} height={72} />
        <p role="status">{texto}</p>
        <span className="barrinha" aria-hidden="true" />
      </div>
    </main>
  )
}
