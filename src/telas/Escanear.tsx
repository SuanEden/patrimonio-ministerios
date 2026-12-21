import { useEffect, useRef, useState, type FormEvent } from 'react'
import jsQR from 'jsqr'
import { APP_URL } from '../lib/app'
import { escolherLeitura, lerEtiqueta } from '../lib/etiqueta'

interface Detector { detect(origem: CanvasImageSource): Promise<{ rawValue: string }[]> }
type DetectorCtor = new (o: { formats: string[] }) => Detector

function lerPixels(origem: CanvasImageSource, w: number, h: number, canvas: HTMLCanvasElement): string | null {
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(origem, 0, 0, w, h)
  return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null
}

export function Escanear({ siglaPadrao, aoLer, continuo = false, titulo = true }: { siglaPadrao: string; aoLer: (codigo: string) => void; continuo?: boolean; titulo?: boolean }) {
  const [ativa, setAtiva] = useState(false)
  const [aviso, setAviso] = useState('')
  const [texto, setTexto] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const opcoes = { appUrl: APP_URL, siglaPadrao }
  const aoLerAtual = useRef(aoLer)
  useEffect(() => { aoLerAtual.current = aoLer })

  function resolver(bruto: string): boolean {
    const codigo = lerEtiqueta(bruto, opcoes)
    if (!codigo) { setAviso('Esse QR não é uma etiqueta deste sistema.'); return false }
    setAviso('')
    aoLerAtual.current(codigo)
    return true
  }

  useEffect(() => {
    if (!ativa) return
    let parar = false
    let timer = 0
    let stream: MediaStream | undefined
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
    const detector = Ctor ? new Ctor({ formats: ['qr_code'] }) : null
    canvas.current ??= document.createElement('canvas')

    async function ciclo() {
      const v = video.current
      if (parar || !v) return
      if (v.readyState >= 2 && v.videoWidth) {
        const nativos = detector ? (await detector.detect(v).catch(() => [])).map(r => r.rawValue) : []
        const lido = escolherLeitura(nativos, () => lerPixels(v, v.videoWidth, v.videoHeight, canvas.current!), s => lerEtiqueta(s, opcoes) !== null)
        if (!parar && lido && resolver(lido)) {
          if (!continuo) return
          timer = window.setTimeout(ciclo, 1500)
          return
        }
      }
      if (!parar) timer = window.setTimeout(ciclo, 250)
    }

    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(async s => {
        if (parar) { s.getTracks().forEach(t => t.stop()); return }
        stream = s
        if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => undefined) }
        void ciclo()
      })
      .catch(() => { setAviso('Não consegui usar a câmera. Permita o acesso no navegador ou use a foto ou a digitação abaixo.'); setAtiva(false) })

    return () => { parar = true; window.clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativa])

  async function daFoto(arquivo: File | undefined) {
    if (!arquivo) return
    const bmp = await createImageBitmap(arquivo).catch(() => null)
    if (!bmp) return setAviso('Não foi possível ler essa imagem.')
    canvas.current ??= document.createElement('canvas')
    const bruto = lerPixels(bmp, bmp.width, bmp.height, canvas.current)
    bmp.close()
    if (!bruto) return setAviso('Não encontrei nenhum QR nessa foto. Tente aproximar mais.')
    resolver(bruto)
  }

  function digitado(ev: FormEvent) {
    ev.preventDefault()
    if (!resolver(texto)) return
    setTexto('')
  }

  return (
    <>
      {titulo && <h1>Escanear etiqueta</h1>}
      <div className="card form-grande">
        {ativa ? (
          <>
            <video ref={video} className="camera" playsInline muted aria-label="Imagem da câmera" />
            <button className="btn btn-sec" onClick={() => setAtiva(false)}>Fechar câmera</button>
          </>
        ) : <button className="btn" onClick={() => { setAviso(''); setAtiva(true) }}>Abrir câmera</button>}
        <label>Ou tire/escolha uma foto do QR
          <input type="file" accept="image/*" capture="environment" onChange={e => { void daFoto(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <form onSubmit={digitado} className="com-botao">
          <input aria-label="Digitar o código da etiqueta" placeholder={`${siglaPadrao}-0014 ou só 14`} value={texto} onChange={e => setTexto(e.target.value)} />
          <button className="btn btn-sec" disabled={!texto.trim()}>Buscar</button>
        </form>
        {aviso && <p className="erro" role="alert">{aviso}</p>}
      </div>
    </>
  )
}
