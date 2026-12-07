// Il trailer che parte da solo, muto, dietro la testata della scheda di un
// titolo, come sulle piattaforme. Qui ciò che si decide senza il browser:
// l'indirizzo del riquadro di YouTube, i messaggi che ci si scambia con lui, e
// quando non deve partire affatto.

export const ORIGINE_YOUTUBE = 'https://www.youtube-nocookie.com'
// Una scelta del dispositivo (non una copia ricostruibile): chi lo ferma non
// lo vuole ritrovare acceso alla scheda dopo.
export const CHIAVE_TRAILER_SOTTOFONDO = 'ciak:trailer-sottofondo'
// Prima si vede la scena ferma: il trailer arriva dopo, a chi è rimasto.
export const ATTESA_MS = 2500

// Muto (se no il browser non lo fa partire da solo), senza comandi né video
// consigliati, e con l'API dei messaggi accesa: è da lì che si sa quando suona
// davvero, e che gli si toglie o rimette l'audio.
export function indirizzoSottofondo(chiave: string, origine: string): string {
  const p = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    controls: '0',
    rel: '0',
    playsinline: '1',
    disablekb: '1',
    iv_load_policy: '3',
    modestbranding: '1',
    enablejsapi: '1',
    origin: origine,
  })
  return `${ORIGINE_YOUTUBE}/embed/${encodeURIComponent(chiave)}?${p.toString()}`
}

// Un comando al lettore di YouTube («playVideo», «pauseVideo», «mute», «unMute»).
export function comando(funzione: 'playVideo' | 'pauseVideo' | 'mute' | 'unMute' | 'seekTo', args: unknown[] = []): string {
  return JSON.stringify({ event: 'command', func: funzione, args })
}

// Il messaggio con cui ci si mette in ascolto: senza, YouTube non dice niente.
export const ASCOLTO = JSON.stringify({ event: 'listening', id: 'ciak', channel: 'widget' })

export type StatoTrailer = 'suona' | 'finito' | 'errore' | null

// Cosa dice un messaggio di YouTube sullo stato del video: «suona» (1),
// «finito» (0), o un errore (video tolto, o che non si lascia incorporare).
// Tutto il resto (tempo, volume, qualità) non interessa: null.
export function statoDaMessaggio(dati: unknown): StatoTrailer {
  let m: unknown = dati
  if (typeof dati === 'string') {
    try {
      m = JSON.parse(dati)
    } catch {
      // Non è un messaggio di YouTube: altri riquadri parlano alla stessa finestra.
      return null
    }
  }
  if (!m || typeof m !== 'object') return null
  const { event, info } = m as { event?: string; info?: unknown }
  if (event === 'onError') return 'errore'
  const stato = event === 'onStateChange' ? info : info && typeof info === 'object' ? (info as { playerState?: unknown }).playerState : undefined
  return stato === 1 ? 'suona' : stato === 0 ? 'finito' : null
}

// Quando il trailer non deve partire da solo: chi ha chiesto meno animazioni,
// chi è senza rete o ha chiesto di risparmiare dati, e gli schermi piccoli
// (sul telefono la testata è stretta, e il video pesa sulla connessione).
export const LARGHEZZA_MINIMA = 768
export function puoPartire({ menoAnimazioni, online, risparmioDati, larghezza }: { menoAnimazioni: boolean; online: boolean; risparmioDati: boolean; larghezza: number }): boolean {
  return !menoAnimazioni && online && !risparmioDati && larghezza >= LARGHEZZA_MINIMA
}

// Se qui il trailer in sottofondo può partire, da ciò che il browser dice.
export function sottofondoConsentito(): boolean {
  if (typeof window === 'undefined') return false
  return puoPartire({
    menoAnimazioni: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    online: navigator.onLine !== false,
    risparmioDati: !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
    larghezza: window.innerWidth,
  })
}
