import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useElementoVideo } from '../lib/useElementoVideo'

// L'alone del lettore, come l'Ambilight delle TV: dietro il riquadro del video
// un disegno piccolissimo della scena (32×18), ingrandito e sfocato, che
// tinge lo sfondo dei colori di ciò che si vede. Si ridisegna qualche volta
// al secondo, non a ogni fotogramma: un alone che segue ogni scatto distrae.
//
// Non legge mai i pixel: disegnare un video di un'altra origine (il server di
// casa senza CORS) su un canvas è permesso, leggerlo no. A schermo intero
// l'alone non si vedrebbe, e con meno animazioni chieste non c'è.

export const INTERVALLO_MS = 250

function menoAnimazioni(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function Ambilight({ videoRef, spento, children }: { videoRef: RefObject<HTMLVideoElement>; spento: boolean; children: ReactNode }) {
  const video = useElementoVideo(videoRef)
  const tela = useRef<HTMLCanvasElement>(null)
  const [ridotte] = useState(menoAnimazioni)
  const attivo = !spento && !ridotte

  useEffect(() => {
    const c = tela.current
    const ctx = c?.getContext('2d')
    if (!attivo || !video || !c || !ctx) return
    const disegna = () => {
      if (video.readyState < 2) return
      try {
        ctx.drawImage(video, 0, 0, c.width, c.height)
      } catch {
        // Un fotogramma che il browser non concede di disegnare (il video
        // cambia sorgente in quel momento): si riprova al giro dopo. Succede
        // a ogni cambio di lingua: segnalarlo riempirebbe il diario.
      }
    }
    let giro: number | null = null
    const parti = () => {
      if (giro === null) giro = window.setInterval(disegna, INTERVALLO_MS)
    }
    const ferma = () => {
      if (giro !== null) window.clearInterval(giro)
      giro = null
      disegna()
    }
    // Anche da fermo e dopo un salto: l'alone dice dove si è.
    disegna()
    if (!video.paused) parti()
    video.addEventListener('play', parti)
    video.addEventListener('pause', ferma)
    video.addEventListener('seeked', disegna)
    video.addEventListener('loadeddata', disegna)
    return () => {
      ferma()
      video.removeEventListener('play', parti)
      video.removeEventListener('pause', ferma)
      video.removeEventListener('seeked', disegna)
      video.removeEventListener('loadeddata', disegna)
    }
  }, [attivo, video])

  return (
    <div className="relative isolate">
      {attivo && (
        <canvas
          ref={tela}
          width={32}
          height={18}
          aria-hidden="true"
          data-testid="ambilight"
          className="pointer-events-none absolute -inset-6 -z-10 h-[calc(100%+3rem)] w-[calc(100%+3rem)] opacity-60 blur-3xl saturate-150"
        />
      )}
      {children}
    </div>
  )
}
