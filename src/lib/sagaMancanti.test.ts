import { describe, it, expect } from 'vitest'
import { filmMancantiDellaSaga } from './sagaMancanti'
import type { MediaItem } from './types'

// I film di una saga che nella videoteca mancano: solo quelli già usciti.

const film = (id: number, title: string, releaseDate: string | null): MediaItem => ({
  id,
  mediaType: 'movie',
  title,
  originalTitle: title,
  overview: '',
  posterPath: null,
  backdropPath: null,
  releaseDate,
  voteAverage: 0,
  genreIds: [],
  originalLanguage: 'en',
})

describe('filmMancantiDellaSaga', () => {
  const saga = [film(348, 'Alien', '1979-05-25'), film(679, 'Aliens', '1986-07-18'), film(8077, 'Alien³', '1992-05-22'), film(1, 'Alien 5', '2099-01-01'), film(2, 'Senza data', null)]

  it('quelli usciti che nella videoteca non ci sono; gli annunciati no', () => {
    expect(filmMancantiDellaSaga(saga, ['movie-348', 'movie-679'], '2026-11-30').map((f) => f.title)).toEqual(['Alien³'])
  })

  it('la chiave è composta: una serie con lo stesso numero non conta come il film', () => {
    expect(filmMancantiDellaSaga(saga, ['tv-8077', 'movie-348', 'movie-679'], '2026-11-30').map((f) => f.id)).toEqual([8077])
  })
})
