import type { VideoFile } from '../fileVideo'
import type { VoceStreaming } from '../streaming'
import { eYoutube } from '../youtube'
import { posterUrl } from '../tmdb'

export interface FilmCorsia {
  id: string
  titolo: string
  file: string
  poster: string | null
}
export const capienza = 720

export function catalogo(video: VideoFile[], archivio: Map<string, VoceStreaming>) {
  const film: FilmCorsia[] = []
  for (const v of video) {
    const voce = archivio.get(v.id)
    if (!voce?.tmdb_id || voce.media_type !== 'movie' || eYoutube(v)) continue
    film.push({ id: v.id, titolo: voce.titolo || v.name, file: v.name, poster: posterUrl(voce.poster_path, 'w185') })
  }
  // Edizioni e parti distinte restano raggiungibili tramite il loro id di file.
  return film.sort((a, b) => a.titolo.localeCompare(b.titolo, 'it', { numeric: true }) || a.id.localeCompare(b.id))
}
