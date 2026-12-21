/** Endereço do app (origem + caminho base), usado nos QR das etiquetas e na leitura. */
export const APP_URL = new URL(import.meta.env.BASE_URL, window.location.origin).toString()
