import { describe, it, expect } from 'vitest'
import { FILTRI_VUOTI } from './diaryFilters'
import { componiDiario, giorniFiltrati, itemRating, senzaDataFiltrati } from './diaryTimeline'
import type { DiaryEntry, UserTitle } from './types'

function voce(over: Partial<DiaryEntry> = {}): DiaryEntry {
  return {
    id: 'd1',
    user_id: 'u',
    tmdb_id: 348,
    media_type: 'movie',
    title: 'Alien',
    poster_path: null,
    watched_on: '2026-03-10',
    rating: null,
    note: null,
    created_at: '2026-03-10T20:00:00Z',
    ...over,
  }
}

function titolo(over: Partial<UserTitle> = {}): UserTitle {
  return {
    id: 't1',
    user_id: 'u',
    tmdb_id: 348,
    media_type: 'movie',
    title: 'Alien',
    poster_path: null,
    status: 'watched',
    is_favorite: false,
    personal_rating: null,
    notes: null,
    watched_at: null,
    genre_ids: [27],
    rewatch: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...over,
  }
}

describe('componiDiario', () => {
  it('una visione senza stelle mostra il voto dato nella scheda del titolo', () => {
    const d = componiDiario([voce()], [titolo({ personal_rating: 4.5 })])
    expect(itemRating(d.timeline[0], d.ratingByTitle)).toBe(4.5)
  })

  it('il voto della visione vince su quello della scheda', () => {
    const d = componiDiario([voce({ rating: 3 })], [titolo({ personal_rating: 4.5 })])
    expect(itemRating(d.timeline[0], d.ratingByTitle)).toBe(3)
  })

  it('un "Visto" già nel diario non compare due volte', () => {
    const d = componiDiario([voce()], [titolo({ watched_at: '2026-03-10T20:00:00Z' })])
    expect(d.timeline).toHaveLength(1)
    expect(d.timeline[0].kind).toBe('diary')
    expect(d.watchedKeys.has('348:movie')).toBe(true)
  })

  it('film e serie con lo stesso numero restano distinti', () => {
    const d = componiDiario([voce()], [titolo({ id: 't2', media_type: 'tv', title: 'Serie 348' })])
    expect(d.watchedUndated.map((w) => w.title)).toEqual(['Serie 348'])
  })

  it('un "Visto" con data entra nella timeline, senza data resta a parte', () => {
    const d = componiDiario(
      [],
      [
        titolo({ id: 'a', tmdb_id: 1, watched_at: '2026-05-02T12:00:00Z' }),
        titolo({ id: 'b', tmdb_id: 2 }),
      ],
    )
    expect(d.timeline.map((it) => it.kind)).toEqual(['watched'])
    expect(d.timeline[0].date).toBe('2026-05-02')
    expect(d.watchedUndated.map((w) => w.id)).toEqual(['b'])
  })

  it('conta le rivisioni e offre gli anni dal più recente', () => {
    const d = componiDiario(
      [voce({ id: 'x', watched_on: '2024-01-01' }), voce({ id: 'y', watched_on: '2026-01-01' })],
      [],
    )
    expect(d.viewingsByTitle['348:movie']).toBe(2)
    expect(d.years).toEqual(['2026', '2024'])
  })

  it('i titoli non "Visto" danno il voto ma non entrano fra i visti', () => {
    const d = componiDiario([], [titolo({ status: 'to_watch', personal_rating: 2 })])
    expect(d.watched).toEqual([])
    expect(d.ratingByTitle.get('348:movie')).toBe(2)
  })
})

describe('giorniFiltrati', () => {
  it('raggruppa per giorno, dal più recente, e applica i filtri', () => {
    const d = componiDiario(
      [
        voce({ id: 'a', watched_on: '2026-01-01', title: 'Alien' }),
        voce({ id: 'b', tmdb_id: 2, watched_on: '2026-02-01', title: 'Heat' }),
        voce({ id: 'c', tmdb_id: 3, watched_on: '2026-02-01', title: 'Aliens' }),
      ],
      [],
    )
    const tutti = giorniFiltrati(d, FILTRI_VUOTI)
    expect(tutti.dates).toEqual(['2026-02-01', '2026-01-01'])
    expect(tutti.groups['2026-02-01']).toHaveLength(2)

    const alien = giorniFiltrati(d, { ...FILTRI_VUOTI, query: 'alien' })
    expect(alien.dates).toEqual(['2026-02-01', '2026-01-01'])
    expect(alien.groups['2026-02-01'].map((it) => (it.kind === 'diary' ? it.entry.id : ''))).toEqual(['c'])
  })

  it('la ricerca guarda anche dentro le recensioni', () => {
    const d = componiDiario([voce({ note: 'Che tensione nella nave' })], [])
    expect(giorniFiltrati(d, { ...FILTRI_VUOTI, query: 'NAVE' }).dates).toEqual(['2026-03-10'])
  })
})

describe('senzaDataFiltrati', () => {
  it('scegliendo un anno i "Visto" senza data spariscono', () => {
    const w = [titolo()]
    expect(senzaDataFiltrati(w, FILTRI_VUOTI)).toHaveLength(1)
    expect(senzaDataFiltrati(w, { ...FILTRI_VUOTI, anno: '2026' })).toEqual([])
  })

  it('gli altri filtri valgono anche per loro', () => {
    const w = [titolo(), titolo({ id: 't2', tmdb_id: 2, media_type: 'tv', genre_ids: [18] })]
    expect(senzaDataFiltrati(w, { ...FILTRI_VUOTI, tipo: 'tv' }).map((t) => t.id)).toEqual(['t2'])
    expect(senzaDataFiltrati(w, { ...FILTRI_VUOTI, genere: 27 }).map((t) => t.id)).toEqual(['t1'])
  })
})
