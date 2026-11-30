import { describe, it, expect } from 'vitest'
import {
  filterKind,
  filtraEOrdina,
  filtraPerRuolo,
  filtraRisultati,
  filtraSenzaOrdinare,
  tendenzePerTipo,
  toBrowseSort,
  type FiltriTitoli,
} from './filtriRicerca'
import type { MediaItem, Person } from './types'

const titolo = (id: number, extra: Partial<MediaItem> = {}): MediaItem => ({
  id,
  mediaType: 'movie',
  title: `Titolo ${id}`,
  originalTitle: null,
  overview: '',
  posterPath: null,
  backdropPath: null,
  releaseDate: null,
  voteAverage: 5,
  genreIds: [],
  originalLanguage: 'en',
  ...extra,
})

const persona = (id: number, department: string | null): Person => ({
  id, name: `P${id}`, profilePath: null, department, knownFor: null,
})

const nessuno: FiltriTitoli = { kind: 'all', minRating: 0, year: '', lang: '' }
const ids = (items: MediaItem[]) => items.map((i) => i.id)

describe('filtri della ricerca', () => {
  it('Ordina diventa il sort di TMDB, la popolarità per difetto', () => {
    expect(toBrowseSort('relevance')).toBe('popular')
    expect(toBrowseSort('rating_desc')).toBe('rating')
    expect(toBrowseSort('date_desc')).toBe('date_desc')
    expect(toBrowseSort('date_asc')).toBe('date_asc')
  })

  it('anime è animazione giapponese, cartoni il resto dell animazione', () => {
    const items = [
      titolo(1, { genreIds: [16], originalLanguage: 'ja' }),
      titolo(2, { genreIds: [16], originalLanguage: 'en' }),
      titolo(3, { genreIds: [18], originalLanguage: 'ja' }),
    ]
    expect(ids(filterKind('anime', items))).toEqual([1])
    expect(ids(filterKind('cartoons', items))).toEqual([2])
  })

  it('tipo, voto, anno e lingua escludono ciò che non torna', () => {
    const items = [
      titolo(1, { mediaType: 'tv', voteAverage: 8, releaseDate: '2020-01-01', originalLanguage: 'it' }),
      titolo(2, { voteAverage: 8, releaseDate: '2020-05-01', originalLanguage: 'it' }),
      titolo(3, { voteAverage: 4, releaseDate: '2020-05-01', originalLanguage: 'it' }),
      titolo(4, { voteAverage: 9, releaseDate: '2019-05-01', originalLanguage: 'it' }),
      titolo(5, { voteAverage: 9, releaseDate: '2020-05-01', originalLanguage: 'fr' }),
    ]
    expect(ids(filtraSenzaOrdinare(items, { kind: 'movie', minRating: 6, year: '2020', lang: 'it' }))).toEqual([2])
  })

  it('senza riordinare tiene l ordine di arrivo', () => {
    const items = [titolo(1, { voteAverage: 3 }), titolo(2, { voteAverage: 9 })]
    expect(ids(filtraSenzaOrdinare(items, nessuno))).toEqual([1, 2])
  })

  it('ordina per data con i titoli senza data in fondo, e per voto', () => {
    const items = [
      titolo(1, { releaseDate: null, voteAverage: 7 }),
      titolo(2, { releaseDate: '2001-01-01', voteAverage: 9 }),
      titolo(3, { releaseDate: '2010-01-01', voteAverage: 6 }),
    ]
    expect(ids(filtraEOrdina(items, nessuno, 'relevance'))).toEqual([1, 2, 3])
    expect(ids(filtraEOrdina(items, nessuno, 'date_desc'))).toEqual([3, 2, 1])
    expect(ids(filtraEOrdina(items, nessuno, 'date_asc'))).toEqual([2, 3, 1])
    expect(ids(filtraEOrdina(items, nessuno, 'rating_desc'))).toEqual([2, 1, 3])
  })

  it('i risultati per titolo con anime scelto tengono solo gli anime', () => {
    const items = [
      titolo(1, { genreIds: [16], originalLanguage: 'ja' }),
      titolo(2, { genreIds: [16], originalLanguage: 'en' }),
    ]
    expect(ids(filtraRisultati(items, { ...nessuno, kind: 'anime' }, 'relevance'))).toEqual([1])
    expect(ids(filtraRisultati(items, nessuno, 'relevance'))).toEqual([1, 2])
  })

  it('le tendenze seguono il tipo solo per Film e Serie TV', () => {
    const items = [titolo(1), titolo(2, { mediaType: 'tv' })]
    expect(ids(tendenzePerTipo(items, 'tv'))).toEqual([2])
    expect(ids(tendenzePerTipo(items, 'all'))).toEqual([1, 2])
    expect(ids(tendenzePerTipo(items, 'anime'))).toEqual([1, 2])
  })

  it('il ruolo filtra per reparto, «Tutti» lascia tutto', () => {
    const people = [persona(1, 'Acting'), persona(2, 'Directing'), persona(3, null)]
    expect(filtraPerRuolo(people, 'directing').map((p) => p.id)).toEqual([2])
    expect(filtraPerRuolo(people, 'all')).toBe(people)
  })
})
