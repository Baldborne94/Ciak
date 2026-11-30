import { useEffect, useState } from 'react'
import { getCollection } from './tmdb'
import { logFailure } from './logFailure'
import type { MediaItem } from './types'

// I film di una saga che nella videoteca non ci sono: hai Alien e Aliens, ti
// manca Alien³. Solo quelli già usciti: quelli annunciati li dicono le «Saghe
// da completare», con l'avviso per l'uscita.

export function filmMancantiDellaSaga(film: MediaItem[], chiaviPresenti: string[], oggi: string): MediaItem[] {
  const presenti = new Set(chiaviPresenti)
  return film.filter((f) => !!f.releaseDate && f.releaseDate <= oggi && !presenti.has(`movie-${f.id}`))
}

// La saga si chiede a TMDB quando la custodia si apre, e si tiene per la visita.
const lette = new Map<number, MediaItem[]>()

export function useFilmMancantiSaga(saga: { id: number } | undefined, chiaviPresenti: string[]): MediaItem[] {
  const id = saga?.id
  const [film, setFilm] = useState<MediaItem[]>(() => (id !== undefined ? (lette.get(id) ?? []) : []))
  useEffect(() => {
    if (id === undefined) return setFilm([])
    const gia = lette.get(id)
    if (gia) return setFilm(gia)
    let vivo = true
    getCollection(id)
      .then((c) => {
        lette.set(id, c.items)
        if (vivo) setFilm(c.items)
      })
      .catch(logFailure('Film della saga per la custodia'))
    return () => {
      vivo = false
    }
  }, [id])
  const oggi = new Date().toISOString().slice(0, 10)
  return filmMancantiDellaSaga(film, chiaviPresenti, oggi)
}
