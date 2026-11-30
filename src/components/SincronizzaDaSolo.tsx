import { useEffect, useRef, useState, type RefObject } from 'react'
import { useElementoVideo } from '../lib/useElementoVideo'
import { contestoAudio } from '../lib/useModalitaNotte'
import { assicuraCollegato, sorgenteElaborabile, type ContestoAudio } from '../lib/modalitaNotte'
import { CAMPIONI_PER_DECIDERE, energiaVoce, migliorSpostamento, voceDa, type Campione } from '../lib/sincroniaAutomatica'
import { leggiVtt } from '../lib/vtt'
import { testoSpostamento } from '../lib/sceltaSottotitoli'
import { logFailure } from '../lib/logFailure'

// «🎧 Sincronizza da solo», accanto ai comandi dello spostamento: Ciak ascolta
// il film per un minuto e mezzo (solo mentre va) e mette le battute dove si
// parla (vedi sincroniaAutomatica.ts). L'audio passa dal Web Audio come per
// la modalità notte, con gli stessi limiti: un file del server di casa chiesto
// senza CORS non si può ascoltare.

const OGNI_MS = 50

type Stato = { tipo: 'fermo' } | { tipo: 'ascolto'; campioni: number } | { tipo: 'fatto'; spostamento: number } | { tipo: 'errore'; messaggio: string }

export default function SincronizzaDaSolo({
  videoRef,
  suono,
  vtt,
  onImposta,
}: {
  videoRef: RefObject<HTMLVideoElement>
  // Chi suona: il video, o l'<audio> della lingua scelta.
  suono: HTMLMediaElement | null
  vtt: string | null
  onImposta: (secondi: number) => void
}) {
  const video = useElementoVideo(videoRef)
  const [stato, setStato] = useState<Stato>({ tipo: 'fermo' })
  const ferma = useRef<(() => void) | null>(null)
  useEffect(() => () => ferma.current?.(), [])

  async function ascolta() {
    const el = suono ?? video
    if (!el || !video || !vtt) return
    if (!sorgenteElaborabile(el.currentSrc || el.src, window.location.origin) && el.crossOrigin !== 'anonymous') {
      return setStato({ tipo: 'errore', messaggio: 'Questo video arriva dal server di casa così com’è: accendi la modalità notte 🌙 (lo richiede in modo che si possa ascoltare) e riprova.' })
    }
    const ctx = contestoAudio()
    if (!ctx) return setStato({ tipo: 'errore', messaggio: 'Questo browser non lascia ascoltare l’audio.' })
    try {
      await ctx.resume()
    } catch (e) {
      logFailure('Sincronia automatica: audio')(e)
    }
    const orecchio = assicuraCollegato(ctx as unknown as ContestoAudio, el) as unknown as AnalyserNode
    const decibel = new Float32Array(orecchio.frequencyBinCount)
    const campioni: Campione[] = []
    setStato({ tipo: 'ascolto', campioni: 0 })
    const giro = window.setInterval(() => {
      // Solo mentre il film va: da fermo l'audio tace e confonderebbe la voce.
      if (video.paused || video.seeking) return
      orecchio.getFloatFrequencyData(decibel)
      campioni.push({ t: video.currentTime, energia: energiaVoce(decibel, ctx.sampleRate, orecchio.fftSize) })
      if (campioni.length % 20 === 0) setStato({ tipo: 'ascolto', campioni: campioni.length })
      if (campioni.length < CAMPIONI_PER_DECIDERE) return
      ferma.current?.()
      const battute = leggiVtt(vtt).filter((b) => b.posizione !== 'alto')
      const esito = migliorSpostamento(voceDa(campioni), battute)
      if (esito.sicuro) {
        onImposta(esito.spostamento)
        setStato({ tipo: 'fatto', spostamento: esito.spostamento })
      } else {
        setStato({ tipo: 'errore', messaggio: 'Non sono sicuro: in questo pezzo si parla poco, o il sottotitolo è di un’altra versione del film. Riprova più avanti, o spostalo a mano.' })
      }
    }, OGNI_MS)
    ferma.current = () => {
      window.clearInterval(giro)
      ferma.current = null
    }
  }

  if (!vtt) return null
  if (stato.tipo === 'ascolto') {
    const secondi = Math.round((stato.campioni * OGNI_MS) / 1000)
    return (
      <span role="status" className="flex items-center gap-2 text-zinc-300">
        🎧 Ascolto il film… {secondi} s su {Math.round((CAMPIONI_PER_DECIDERE * OGNI_MS) / 1000)}
        {video?.paused && ' (fai ripartire il film)'}
        <button
          type="button"
          onClick={() => {
            ferma.current?.()
            setStato({ tipo: 'fermo' })
          }}
          className="btn-ghost px-2 py-1"
        >
          Annulla
        </button>
      </span>
    )
  }
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => void ascolta()}
        className="btn-ghost px-2 py-1"
        title="Ascolto il film per un minuto e mezzo mentre lo guardi, e metto le battute dove si parla"
      >
        🎧 Sincronizza da solo
      </button>
      {stato.tipo === 'fatto' && <span role="status" className="text-emerald-300">✓ {testoSpostamento(stato.spostamento)}</span>}
      {stato.tipo === 'errore' && (
        <span role="alert" className="text-amber-300">
          {stato.messaggio}
        </span>
      )}
    </span>
  )
}
