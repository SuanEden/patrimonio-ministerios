/** Lado ilustrado da tela de entrada: desenho próprio (igreja, árvores e pessoas) e a onda que separa do formulário. */
export function ArteEntrada() {
  const pessoa = (x: number, cor: string) => <g transform={`translate(${x} 214)`} fill={cor}><circle cy="-34" r="8" /><path d="M-10 0V-14a10 10 0 0 1 20 0V0z" /></g>
  return (
    <div className="login-arte">
      <span className="login-marca"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={28} height={28} />Ministérios</span>
      <svg className="cena" viewBox="0 0 360 240" aria-hidden="true">
        <path d="M40 150C20 80 90 20 170 34s170 20 160 110-90 90-170 84S55 205 40 150z" fill="var(--mancha)" opacity=".28" />
        <circle cx="284" cy="62" r="20" fill="var(--sol)" />
        <g fill="var(--casa)"><path d="M138 214v-92l42-34 42 34v92z" /><path d="M176 88V58h8v30z" /><path d="M168 66h24v7h-24z" /></g>
        <g fill="var(--janela)"><path d="M167 214v-34a13 13 0 0 1 26 0v34z" /><circle cx="180" cy="128" r="11" /><path d="M148 148h12v24h-12zM200 148h12v24h-12z" /></g>
        <g fill="var(--folha)"><circle cx="82" cy="160" r="30" /><circle cx="104" cy="178" r="22" /><circle cx="270" cy="170" r="26" /></g>
        <path d="M84 178v36M270 184v30" stroke="var(--casa)" strokeWidth="5" />
        {pessoa(122, 'var(--sol)')}{pessoa(240, 'var(--folha)')}{pessoa(304, 'var(--casa)')}
        <path d="M30 216h300" stroke="var(--casa)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <svg className="login-onda" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="onda-baixo" d="M0 100V55C20 0 45 20 65 55s25 20 35-10v55z" />
        <path className="onda-lado" d="M100 0H55C0 20 20 40 55 60s35 30-5 40h50z" />
      </svg>
    </div>
  )
}
