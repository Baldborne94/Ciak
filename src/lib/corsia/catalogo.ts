import { factsKey, getCachedFacts } from '../titleFactsCache'
import type { TitleFacts } from '../types'
import { analizzaNomeFilm } from '../sottotitoli'
import { formato, type Supporto } from './formati'
import type { VideoFile } from '../fileVideo'
import type { VoceStreaming } from '../streaming'
import { eYoutube } from '../youtube'
import { posterUrl } from '../tmdb'

export interface FilmCorsia {
  id: string
  titolo: string
  file: string
  poster: string | null
  hd?: string | null
  dati?: TitleFacts
  anno?: number
  minuti?: number
  supporto?: Supporto
}
export const capienza = 720

export function catalogo(video: VideoFile[], archivio: Map<string, VoceStreaming>, campione = false) {
  const film: FilmCorsia[] = []
  // Una sola lettura per l'intero campionario, senza interrogare TMDB per ogni episodio.
  const dati = campione
    ? getCachedFacts(
        Array.from(archivio.values()).flatMap((v) =>
          v.media_type && v.tmdb_id ? [factsKey(v.media_type, v.tmdb_id)] : [],
        ),
      )
    : undefined
  for (const v of video) {
    const voce = archivio.get(v.id)
    if (
      !voce?.tmdb_id ||
      !voce.media_type ||
      (voce.media_type !== 'movie' && !(campione && voce.media_type === 'tv')) ||
      eYoutube(v)
    )
      continue
    const titolo = voce.titolo || v.name
    const base = {
      id: v.id,
      titolo,
      file: v.name,
      poster: posterUrl(voce.poster_path, 'w185'),
    }
    if (!campione) {
      film.push(base)
      continue
    }
    const fonti = [v.name, v.cartella, v.serie, v.sopra].filter((s): s is string => !!s)
    const scheda = dati?.get(factsKey(voce.media_type, voce.tmdb_id))
    const anno = scheda?.year ?? fonti.map((s) => analizzaNomeFilm(s).anno).find(Boolean)
    const episodio =
      voce.media_type === 'tv' && voce.episodio != null
        ? ' · ' + (voce.stagione != null ? 'S' + voce.stagione : '') + 'E' + voce.episodio
        : ''
    film.push({
      ...base,
      titolo: titolo + episodio,
      anno,
      dati: scheda,
      supporto: formato(fonti.join(' / '), anno),
      hd: posterUrl(voce.poster_path, 'w500'),
      minuti: voce.durata ? Math.round(voce.durata / 60) : (scheda?.runtime ?? undefined),
    })
  }
  // Edizioni e parti distinte restano raggiungibili tramite il loro id di file.
  return film.sort(
    (a, b) => a.titolo.localeCompare(b.titolo, 'it', { numeric: true }) || a.id.localeCompare(b.id),
  )
}
