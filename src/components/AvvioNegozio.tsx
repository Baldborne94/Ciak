import { useEffect, useRef, useState } from 'react'
import { logFailure } from '../lib/logFailure'

export default function AvvioNegozio({ video, attesa }: { video: HTMLVideoElement | null; attesa: boolean }) {
  const [bloccato, mostra] = useState<HTMLVideoElement | null>(null)
  const concluso = useRef<HTMLVideoElement | null>(null)
  const riprova = useRef<() => void>(() => {})
  useEffect(() => {
    if (!video || attesa || concluso.current === video) return
    const v = video
    let vivo = true,
      tentato = false
    function fine() {
      concluso.current = v
      mostra(null)
    }
    // Il flusso HLS può ricevere i metadati dopo la richiesta di autoplay.
    // Una volta partito, anche se si cambia traccia, la pausa appartiene allo spettatore.
    function avvia() {
      if (!vivo || concluso.current === v || !v.paused || v.ended || v.error || v.readyState < 1) return
      tentato = true
      void v.play().catch((e: unknown) => {
        if (!vivo || concluso.current === v || !v.paused) return
        if (!(e instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(e.name)))
          logFailure('Avvio nel negozio')(e)
        mostra(v)
      })
    }
    function pronto() {
      if (!tentato) avvia()
    }
    riprova.current = avvia
    v.addEventListener('loadedmetadata', pronto)
    v.addEventListener('canplay', pronto)
    v.addEventListener('playing', fine)
    v.addEventListener('pause', fine)
    pronto()
    return () => {
      vivo = false
      v.removeEventListener('loadedmetadata', pronto)
      v.removeEventListener('canplay', pronto)
      v.removeEventListener('playing', fine)
      v.removeEventListener('pause', fine)
    }
  }, [video, attesa])
  if (attesa || !video || bloccato !== video) return null
  return (
    <button
      type="button"
      className="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-6 py-3 font-bold text-black"
      onClick={(e) => {
        e.stopPropagation()
        riprova.current()
      }}
    >
      Avvia film
    </button>
  )
}
