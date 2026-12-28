/** Etiqueta padrão da igreja: 60 × 25 mm (as medidas do desenho são em milímetros). */
export function Etiqueta({ codigo, ministerio, unidade, qr }: { codigo: string; ministerio: string; unidade: string; qr?: string }) {
  const nome = ministerio.toLocaleUpperCase('pt-BR')
  const topo = unidade.toLocaleUpperCase('pt-BR')
  return (
    <svg className="etiqueta-padrao" viewBox="0 0 60 25" role="img" aria-label={`Etiqueta ${codigo}`} fontFamily="Lato, 'Segoe UI', Arial, sans-serif" fontWeight="800">
      <rect x=".1" y=".1" width="59.8" height="24.8" rx="2" fill="#fff" stroke="#222" strokeWidth=".2" />
      <path d="M2 0H16.2L10 25H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2Z" fill="#111217" />
      <path d="M16.2 0h.9L10.9 25H10Z" fill="#e51c26" />
      <image href={`${import.meta.env.BASE_URL}chama.png`} x="1.4" y="4" width="8.93" height="17" />
      {topo && <>
        <text x="16.4" y="5.9" fontSize="2" fontStyle="italic" fill="#111" {...(topo.length > 15 ? { textLength: 17, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{topo}</text>
        <path d="M16.2 7h18.2" stroke="#e51c26" strokeWidth=".3" />
      </>}
      <rect x="14.8" y="8.4" width="20.7" height="6.4" rx="1.2" fill="#111217" stroke="#e51c26" strokeWidth=".3" />
      <text x="25.1" y="13.2" fontSize="4.4" fontStyle="italic" textAnchor="middle" fill="#fff" {...(nome.length > 7 ? { textLength: 18.6, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{nome}</text>
      <rect x="13.8" y="16.2" width="21.7" height="5.6" rx="1.2" fill="#fff" stroke="#e51c26" strokeWidth=".5" />
      <text x="24.65" y="20.3" fontSize="3.7" textAnchor="middle" fill="#111">{codigo}</text>
      {qr && <image href={qr} x="36.5" y="1.5" width="22" height="22" />}
    </svg>
  )
}
