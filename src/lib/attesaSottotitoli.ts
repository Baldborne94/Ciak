import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { infoVideoJellyfin, sottotitoliDaChiedere, sottotitoloJellyfin } from './jellyfin'
import { leggiLinguaSottotitoli } from './sceltaSottotitoli'
import { logFailure } from './logFailure'
import type { StatoSottotitoli } from './useSottotitoli'

// I sottotitoli dentro un MKV Jellyfin li estrae leggendo il file: la prima
// volta ci mette secondi, e intanto il film partiva senza, con le prime
// battute perse. Chi li tiene accesi aspetta che arrivino, al più
// ATTESA_MASSIMA_MS e con «Guarda senza aspettare»; e mentre guarda un
// episodio Jellyfin prepara già quelli del successivo (usePreparaProssimo),
// così di solito non si aspetta affatto.

export const ATTESA_MASSIMA_MS = 15_000

// Si aspetta solo chi li vuole (una lingua scelta, non «nessuno») e finché
// non ne è arrivato nessuno: il primo che arriva basta per partire.
export function daAspettare(lingua: string | null, stato: StatoSottotitoli): boolean {
  return lingua !== null && stato === 'cerco'
}

export function useAttesaSottotitoli(videoRef: RefObject<HTMLVideoElement | null>, fileId: string, stato: StatoSottotitoli) {
  const [lingua] = useState(leggiLinguaSottotitoli)
  const [liberato, setLiberato] = useState<string | null>(null)
  const inAttesa = liberato !== fileId && daAspettare(lingua, stato)
  const attesa = useRef(inAttesa)
  attesa.current = inAttesa
  // L'attesa ha fermato la partenza da sola del video: finita, lo fa ripartire.
  // Solo allora si dice «Preparo i sottotitoli…» (un video che non è partito
  // non ha niente da spiegare).
  const fermato = useRef(false)
  const [fermo, setFermo] = useState(false)

  // Il tempo massimo, per ogni video.
  useEffect(() => {
    fermato.current = false
    setFermo(false)
    const t = setTimeout(() => setLiberato(fileId), ATTESA_MASSIMA_MS)
    return () => clearTimeout(t)
  }, [fileId])

  useEffect(() => {
    if (inAttesa || !fermato.current) return
    fermato.current = false
    setFermo(false)
    const v = videoRef.current
    if (v && v.paused && !v.ended) v.play().catch(logFailure('Partenza dopo i sottotitoli'))
  }, [inAttesa, videoRef])

  // Dal «play» del video: la prima partenza (quella automatica) durante
  // l'attesa si ferma; una dopo è chi preme play, e vince lui.
  const suPlay = useCallback(
    (v: HTMLVideoElement) => {
      if (!attesa.current) return
      if (!fermato.current) {
        fermato.current = true
        setFermo(true)
        v.pause()
      } else {
        fermato.current = false
        setFermo(false)
        setLiberato(fileId)
      }
    },
    [fileId],
  )
  const guardaSubito = useCallback(() => setLiberato(fileId), [fileId])
  return { inAttesa, fermo: inAttesa && fermo, suPlay, guardaSubito }
}

// I sottotitoli dell'episodio dopo, chiesti mentre si guarda questo: Jellyfin
// li estrae una volta e poi li tiene pronti. Una volta per episodio, e solo
// dopo il primo minuto (chi salta da un episodio all'altro non lo carica).
const GIA_PREPARATI = new Set<string>()
export const DOPO_SECONDI = 60

export function usePreparaProssimo(videoRef: RefObject<HTMLVideoElement | null>, prossimoId: string | null | undefined) {
  useEffect(() => {
    if (!prossimoId || !prossimoId.startsWith('jf-') || GIA_PREPARATI.has(prossimoId)) return
    const id = prossimoId
    const prepara = () => {
      if ((videoRef.current?.currentTime ?? 0) < DOPO_SECONDI || GIA_PREPARATI.has(id)) return
      GIA_PREPARATI.add(id)
      clearInterval(t)
      infoVideoJellyfin(id)
        .then((info) => Promise.all(sottotitoliDaChiedere(info.sottotitoli).map((s) => fetch(sottotitoloJellyfin(id, info, s.indice)).then((r) => r.text()))))
        .catch((e: unknown) => {
          GIA_PREPARATI.delete(id)
          logFailure('Sottotitoli dell’episodio dopo, preparati in anticipo')(e)
        })
    }
    const t = setInterval(prepara, 5000)
    return () => clearInterval(t)
  }, [prossimoId, videoRef])
}

export function dimenticaPreparati(): void {
  GIA_PREPARATI.clear()
}
