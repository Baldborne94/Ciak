import { useEffect, useState } from 'react'
import { coloriDaPalette, paletteDaPixel, type ColoriLocandina } from './coloriLocandina'
import { logFailure } from './logFailure'

// Una copia minuscola basta: servono le masse di colore, non i dettagli, e
// 32×48 pixel (le proporzioni di una locandina) sono 1536 da contare.
const LARGHEZZA = 32
const ALTEZZA = 48

// Per indirizzo: tornando a una scheda i colori ci sono subito, senza
// ricaricare l'immagine né ridisegnare la testata a metà.
const giaLetti = new Map<string, ColoriLocandina | null>()

function leggiColori(img: HTMLImageElement): ColoriLocandina | null {
  const canvas = document.createElement('canvas')
  canvas.width = LARGHEZZA
  canvas.height = ALTEZZA
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('canvas 2D non disponibile')
  ctx.drawImage(img, 0, 0, LARGHEZZA, ALTEZZA)
  // Lancia (SecurityError) se il canvas è «sporco»: un'immagine arrivata
  // senza il permesso CORS non si lascia leggere.
  const { data } = ctx.getImageData(0, 0, LARGHEZZA, ALTEZZA)
  return coloriDaPalette(paletteDaPixel(data))
}

// I colori della locandina all'indirizzo dato, o null finché non ci sono (e
// per sempre se non si possono leggere: la scheda resta col suo aspetto).
// Le immagini di TMDB mandano Access-Control-Allow-Origin, quindi con
// `crossOrigin = 'anonymous'` il canvas resta leggibile.
export function useColoriLocandina(url: string | null): ColoriLocandina | null {
  const [colori, setColori] = useState<ColoriLocandina | null>(() => (url ? giaLetti.get(url) ?? null : null))

  useEffect(() => {
    if (!url) {
      setColori(null)
      return
    }
    if (giaLetti.has(url)) {
      setColori(giaLetti.get(url) ?? null)
      return
    }
    setColori(null)
    let annullata = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => {
      if (annullata) return
      try {
        const letti = leggiColori(img)
        giaLetti.set(url, letti)
        setColori(letti)
      } catch (e) {
        // Non si riprova a ogni visita: il risultato sarebbe lo stesso.
        giaLetti.set(url, null)
        logFailure('colori della locandina non letti')(e)
      }
    }
    img.onerror = () => {
      // Senza rete un'immagine che non arriva è attesa, non un guasto.
      if (annullata || !navigator.onLine) return
      logFailure('colori della locandina non letti')(new Error('immagine non caricata'))
    }
    img.src = url
    return () => {
      annullata = true
      img.onload = null
      img.onerror = null
    }
  }, [url])

  return colori
}
