// Senha provisória: sem letras e números que se confundem (0/O, 1/l/I). A pessoa troca no primeiro acesso.
const LETRAS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function gerarSenha(tamanho = 10): string {
  const limite = 256 - (256 % LETRAS.length)   // descarta o resto para todas as letras terem a mesma chance
  let senha = ''
  while (senha.length < tamanho) {
    for (const n of crypto.getRandomValues(new Uint8Array(tamanho))) {
      if (n < limite && senha.length < tamanho) senha += LETRAS[n % LETRAS.length]
    }
  }
  return senha
}
