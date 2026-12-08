import type { ContinueItem } from './episodes'
import type { FilmAMeta } from './filmAMeta'
import type { VoceStreaming } from './streaming'

// «Riprendi a guardare» com'era l'ultima volta, per mostrarlo subito
// aprendo la Sala: le serie chiedono gli episodi visti a Supabase e i totali a
// TMDB, i film a metà tutta la videoteca, e la fila compariva dopo qualche
// secondo, a pagina già disegnata. Poi arrivano i dati freschi e la
// sostituiscono. Una copia piccola (una manciata di titoli), ricostruibile:
// sta fra le RICOSTRUIBILI di spazioLocale.

export const PREFISSO_RIPRENDI = 'ciak:riprendi:'
const VERSIONE = 'v1'

export interface CopiaRiprendi {
  serie: ContinueItem[]
  // Le righe della videoteca che la fila usa: i film a metà e, per ogni
  // serie, il file dell'episodio da cui riprendere (il «Guarda S1E3»).
  voci: VoceStreaming[]
}

function chiave(userId: string): string {
  return `${PREFISSO_RIPRENDI}${VERSIONE}:${userId}`
}

export function vociDaRicordare(film: FilmAMeta[], serie: ContinueItem[], videoteca: VoceStreaming[]): VoceStreaming[] {
  const prossimi = new Set(serie.map((s) => `${s.tvId}-${s.season}-${s.episode}`))
  const episodi = videoteca.filter((v) => v.media_type === 'tv' && prossimi.has(`${v.tmdb_id}-${v.stagione}-${v.episodio}`))
  return [...film.map((f) => f.voce), ...episodi]
}

export function leggiRiprendi(userId: string): CopiaRiprendi | null {
  try {
    const grezzo = localStorage.getItem(chiave(userId))
    if (!grezzo) return null
    const c = JSON.parse(grezzo) as Partial<CopiaRiprendi>
    return Array.isArray(c.serie) && Array.isArray(c.voci) ? { serie: c.serie, voci: c.voci } : null
  } catch {
    return null
  }
}

export function salvaRiprendi(userId: string, copia: CopiaRiprendi): void {
  try {
    localStorage.setItem(chiave(userId), JSON.stringify(copia))
  } catch {
    // Spazio finito: è un di più, e alla prossima apertura la fila arriva
    // comunque, solo un attimo dopo.
  }
}
