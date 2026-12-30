import type { UserTitle } from './types'
import type { VoceStreaming } from './streaming'

export function confrontaIdeale(titoli: UserTitle[], file: { id: string }[], archivio: Map<string, VoceStreaming>) {
  const presenti = new Set(file.map(v => v.id))
  const noti = new Set<number>()
  const disponibili = new Set<number>()
  for (const [id, voce] of archivio) {
    if (voce.media_type !== 'movie' || !voce.tmdb_id) continue
    noti.add(voce.tmdb_id)
    if (presenti.has(id)) disponibili.add(voce.tmdb_id)
  }
  // Il tipo è già limitato ai film su entrambi i lati del confronto.
  const film = titoli.filter(t => t.media_type === 'movie' && (t.is_favorite || (t.personal_rating ?? 0) >= 4))
  return film.map(t => ({
    film: t,
    presente: disponibili.has(t.tmdb_id),
    storico: noti.has(t.tmdb_id) && !disponibili.has(t.tmdb_id),
  })).sort((a, b) => Number(b.film.is_favorite) - Number(a.film.is_favorite)
    || (b.film.personal_rating ?? 0) - (a.film.personal_rating ?? 0)
    || a.film.title.localeCompare(b.film.title, 'it'))
}
