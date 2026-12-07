import { tmdbFetch } from './client'
import { scegliLogo, type LogoTmdb } from './images'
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
  // Il titolo disegnato (percorso TMDB), per la vetrina e le schede: al posto
  // del testo, come sulle piattaforme. Null se TMDB non ne ha uno adatto.
  logo: string | null
  voto: number | null // la media di TMDB, solo con abbastanza voti da contare
}

// Sotto questi voti la media di TMDB è il parere di pochi: non si mostra.
const VOTI_MINIMI = 20

export async function getRetroCustodia(type: TmdbType, id: number): Promise<RetroCustodia> {
  // I video e le immagini nella stessa richiesta: il trailer, anche in
  // italiano, e il logo (senza `include_image_language` TMDB dà solo le
  // immagini nella lingua della richiesta, cioè quasi mai un logo).
  const raw = await tmdbFetch<RawDetail & { images?: { logos?: LogoTmdb[] } }>(`/${type}/${id}`, {
    append_to_response: 'videos,images',
    include_video_language: 'it,en',
    include_image_language: 'it,en,null',
  })
  let trama = raw.overview?.trim() ?? ''
  // Molti titoli non hanno la trama in italiano: meglio quella inglese di un retro vuoto.
  if (!trama) trama = (await tmdbFetch<RawDetail>(`/${type}/${id}`, { language: 'en-US' }).catch(() => null))?.overview?.trim() ?? ''
  return {
    trama,
    slogan: raw.tagline?.trim() || null,
    immagine: raw.backdrop_path ?? null,
    durata: raw.runtime || raw.episode_run_time?.[0] || null,
    trailer: scegliTrailer(raw.videos?.results ?? []),
    logo: scegliLogo(raw.images?.logos),
    voto: raw.vote_average && (raw.vote_count ?? 0) >= VOTI_MINIMI ? Math.round(raw.vote_average * 10) / 10 : null,
  }
}
