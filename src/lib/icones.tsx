const CAMINHOS = {
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  estoque: 'M3 7.5l9-4.5 9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9',
  escanear: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v3M20 20h-3',
  orcamentos: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  mais: 'M4 7h16M4 12h16M4 17h16',
  etiquetas: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  inventario: 'M9 4h6v3H9zM9 5.5H6V21h12V5.5h-3M9 14l2 2 4-4',
  agenda: 'M4 5.5h16V21H4zM4 10h16M8 3v5M16 3v5',
  escalas: 'M4 5.5h16V21H4zM4 10h16M8 3v5M16 3v5M8.5 15.5l2.2 2.2 4.8-4.8',
  caixa: 'M3 7h17v13H3zM3 7l13-3v3M16 13.5h.01M20 11h-5a2.5 2.5 0 000 5h5',
  emprestimos: 'M4 8h14l-4-4M20 16H6l4 4',
  relatorios: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  ministerios: 'M4 21V9l8-6 8 6v12M9 21v-6h6v6',
  cadeado: 'M6 11h12v9H6zM9 11V8a3 3 0 016 0v3',
  membros: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.5-3.5 3.2-5.5 6.5-5.5s6 2 6.5 5.5M16 4.5a3.5 3.5 0 010 6.5M18 15c2 .7 3.2 2.4 3.5 5',
  importar: 'M12 3v11M8 10l4 4 4-4M4 17v3h16v-3',
  tema: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  sair: 'M14 4H5v16h9M10 12h10M17 8l4 4-4 4',
  mais_item: 'M12 5v14M5 12h14',
  consumivel: 'M5 8h14l-1 13H6zM8 8V5h8v3',
  documento: 'M6 3h9l4 4v14H6zM15 3v4h4',
  lapis: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  imagem: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 8.5h.01',
  completar: 'M4 5h10M4 10h7M4 15h6M13 17l3 3 5-6',
  abrir: 'M6 9l6 6 6-6',
  olho: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  olho_fechado: 'M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.4 0 10 7 10 7a18 18 0 01-3 3.8M6.5 6.6C3.6 8.5 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4',
  cor: 'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h3a3 3 0 003-3c0-6-4-11-9-11zM7.5 11h.01M10 7.5h.01M15 7.5h.01',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  microfone: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM5 11a7 7 0 0014 0M12 18v3',
  computador: 'M3 5h18v11H3zM8 20h8M12 16v4',
  cabo: 'M8 3v5M16 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4',
  luz: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10c1 1 1 2 1 2h6s0-1 1-2a6 6 0 00-4-10z',
  ferramenta: 'M14 6a4 4 0 00-5 5l-6 6 3 3 6-6a4 4 0 005-5l-3 3-3-3z',
  local: 'M12 21s7-6 7-11a7 7 0 00-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  certo: 'M5 12.5l4.5 4.5L19 7.5',
} as const

export type NomeIcone = keyof typeof CAMINHOS

export function Icone({ nome, tamanho = 22 }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg className="svg" width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={CAMINHOS[nome]} />
    </svg>
  )
}
