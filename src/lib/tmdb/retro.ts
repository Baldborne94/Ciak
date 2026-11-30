import { tmdbFetch } from './client'
import { scegliTrailer, type RawDetail } from './raw'
import type { TmdbType } from '../types'

// Il retro della custodia nella cineteca: la trama, lo slogan, un'immagine
// del film e la durata, come sul retro di un Blu-ray. Una richiesta sola e
// leggera (i dettagli interi ne fanno tre, coi consigliati), chiesta quando
// la custodia si gira, non per ogni custodia sullo scaffale.

export interface RetroCustodia {
  trama: string
  slogan: string | null
  immagine: string | null // percorso TMDB dello sfondo
  durata: number | null // minuti; di una serie, quella di un episodio
  trailer: string | null // la chiave di YouTube, scelta come nella scheda del titolo
}

export async function getRetroCustodia(type: TmdbType, id: number): Promise<RetroCustodia> {
  // I video nella stessa richiesta: il trailer, anche in italiano.
  const raw = await tmdbFetch<RawDetail>(`/${type}/${id}`, { append_to_response: 'videos', include_video_language: 'it,en' })
  let trama = raw.overview?.trim() ?? ''
  // Molti titoli non hanno la trama in italiano: meglio quella inglese di un retro vuoto.
  if (!trama) trama = (await tmdbFetch<RawDetail>(`/${type}/${id}`, { language: 'en-US' }).catch(() => null))?.overview?.trim() ?? ''
  return {
    trama,
    slogan: raw.tagline?.trim() || null,
    immagine: raw.backdrop_path ?? null,
    durata: raw.runtime || raw.episode_run_time?.[0] || null,
    trailer: scegliTrailer(raw.videos?.results ?? []),
  }
}
