// Che fare quando hls.js si ferma su un errore del server di casa. Logica pura,
// separata da useHls perché si possa provare senza un browser né Jellyfin.

// Gli errori sull'indice del video (master.m3u8). Qui `startLoad()` non serve:
// riprende a scaricare i pezzi, ma senza l'indice non ce n'è nessuno, e il
// lettore restava fermo in silenzio finché il guardiano dell'avvio, dopo venti
// secondi, non incolpava il PC spento. Jellyfin che rifiuta la richiesta
// (permessi, parametri) non lo scrive nemmeno nel suo log: l'unico posto in
// cui si vede il perché è la risposta, e va detta.
const ERRORI_INDICE = new Set(['manifestLoadError', 'manifestLoadTimeOut', 'manifestParsingError'])

export interface ErroreHls {
  fatal: boolean
  type: string // 'networkError' | 'mediaError' | …
  details: string
  response?: { code?: number; text?: string }
  networkDetails?: unknown
}

export type EsitoErroreHls =
  | { azione: 'ignora' }
  | { azione: 'riprova' }
  | { azione: 'recupera' }
  | { azione: 'ferma'; messaggio: string }

export const RIPRESE_HLS = 3

// Il testo che Jellyfin manda col rifiuto, accorciato: di solito una riga
// («Error processing request», o il motivo vero).
function corpoRisposta(dettagli: unknown): string {
  const testo = (dettagli as { responseText?: unknown } | null)?.responseText
  if (typeof testo !== 'string') return ''
  const pulito = testo.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return pulito.length > 160 ? `${pulito.slice(0, 160)}…` : pulito
}

export function esitoErroreHls(dati: ErroreHls, riprese: number): EsitoErroreHls {
  if (!dati.fatal) return { azione: 'ignora' }
  if (ERRORI_INDICE.has(dati.details)) {
    const codice = dati.response?.code ?? 0
    const corpo = corpoRisposta(dati.networkDetails)
    const perche = corpo ? ` Jellyfin dice: «${corpo}».` : ''
    if (codice === 401) {
      return {
        azione: 'ferma',
        messaggio: `Jellyfin non accetta l’accesso di Ciak a questo video (HTTP 401).${perche} Scollega e ricollega il server di casa; se non basta, Jellyfin è più nuovo di quanto Ciak sappia.`,
      }
    }
    if (codice === 403) {
      return {
        azione: 'ferma',
        messaggio: `Jellyfin non lascia guardare a questo utente i video convertiti (HTTP ${codice}).${perche} In Jellyfin: Dashboard → Utenti → il tuo utente → spunta «Consenti la riproduzione multimediale con transcodifica».`,
      }
    }
    if (codice > 0) {
      return {
        azione: 'ferma',
        messaggio: `Jellyfin ha rifiutato di convertire questo video (HTTP ${codice}).${perche}`,
      }
    }
    if (dati.details === 'manifestParsingError') {
      return { azione: 'ferma', messaggio: 'Jellyfin ha risposto, ma non con un video: controlla l’indirizzo del server di casa.' }
    }
    // Nessuna risposta: rete giù, o il browser l'ha bloccata (CORS).
    return { azione: 'ferma', messaggio: 'Il server di casa non risponde più: il PC è acceso, con Jellyfin aperto?' }
  }
  // Qualche intoppo di rete si riprova; di fila, vuol dire server spento.
  if (dati.type === 'networkError' && riprese < RIPRESE_HLS) return { azione: 'riprova' }
  if (dati.type === 'mediaError' && riprese < RIPRESE_HLS) return { azione: 'recupera' }
  return {
    azione: 'ferma',
    messaggio:
      dati.type === 'networkError'
        ? 'Il server di casa non risponde più: il PC è acceso, con Jellyfin aperto?'
        : `Il server di casa non riesce a convertire questo video (${dati.details}).`,
  }
}
