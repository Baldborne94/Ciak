import type { Episode } from './types'

// «Nelle puntate precedenti»: riprendendo una serie dopo settimane non si
// ricorda dove si era. Claude riassume la storia fin qui dalle trame di TMDB
// degli episodi PRIMA di quello che si sta per vedere: di quelli dopo non sa
// niente, quindi non può anticiparli (vedi api/riassunto.ts).

export interface EpisodioTrama {
  stagione: number
  episodio: number
  titolo: string
  trama: string
}

// Quante stagioni chiedere a TMDB: quella in corso e le due prima bastano a
// ricordare dove si era, e una serie da dieci stagioni non fa dieci richieste.
export const STAGIONI_INDIETRO = 2
// Quanti episodi al più si mandano: i più recenti, che contano di più.
export const MAX_EPISODI = 40

export function stagioniDaChiedere(stagione: number): number[] {
  const prima = Math.max(1, stagione - STAGIONI_INDIETRO)
  return Array.from({ length: stagione - prima + 1 }, (_, i) => prima + i)
}

// Gli episodi già passati (degli speciali, stagione 0, non si sa dove stiano
// nella storia), con una trama, in ordine; gli ultimi MAX_EPISODI.
export function episodiPrecedenti(stagioni: { numero: number; episodi: Pick<Episode, 'episodeNumber' | 'name' | 'overview'>[] }[], stagione: number, episodio: number): EpisodioTrama[] {
  const prima = (s: number, e: number) => s < stagione || (s === stagione && e < episodio)
  return stagioni
    .filter((s) => s.numero > 0)
    .flatMap((s) =>
      s.episodi
        .filter((e) => prima(s.numero, e.episodeNumber) && e.overview.trim())
        .map((e) => ({ stagione: s.numero, episodio: e.episodeNumber, titolo: e.name, trama: e.overview.trim() })),
    )
    .sort((a, b) => a.stagione - b.stagione || a.episodio - b.episodio)
    .slice(-MAX_EPISODI)
}

// C'è qualcosa da riassumere: una serie riconosciuta, e non il primo episodio.
export function haPuntatePrecedenti(v: { media_type: string | null; tmdb_id: number | null; stagione: number | null; episodio: number | null } | null): boolean {
  return !!v && v.media_type === 'tv' && !!v.tmdb_id && !!v.stagione && v.stagione > 0 && !!v.episodio && (v.stagione > 1 || v.episodio > 1)
}

// Lo stesso riassunto si ricorda: rivederlo non costa un altro credito AI.
// È una copia ricostruibile (vedi spazioLocale.ts).
export const PREFISSO_RIASSUNTI = 'ciak:riassunto:'
const chiave = (tmdbId: number, stagione: number, episodio: number) => `${PREFISSO_RIASSUNTI}v1:tv-${tmdbId}-${stagione}-${episodio}`

export function riassuntoSalvato(tmdbId: number, stagione: number, episodio: number): string | null {
  try {
    return localStorage.getItem(chiave(tmdbId, stagione, episodio))
  } catch {
    return null
  }
}

export function salvaRiassunto(tmdbId: number, stagione: number, episodio: number, testo: string): void {
  try {
    localStorage.setItem(chiave(tmdbId, stagione, episodio), testo)
  } catch {
    // Pieno o non disponibile: la volta dopo lo si richiede, niente di perso.
  }
}
