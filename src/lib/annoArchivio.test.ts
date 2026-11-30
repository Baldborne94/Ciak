import { describe, it, expect } from 'vitest'
import { anniConVisioni, MAX_LOCANDINE, riepilogoArchivio } from './annoArchivio'
import type { DiaryEntry, TitleFacts } from './types'

let n = 0
const visione = (tmdb_id: number, title: string, watched_on: string, o: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: `d${n++}`,
  user_id: 'u',
  tmdb_id,
  media_type: 'movie',
  title,
  poster_path: `/${tmdb_id}.jpg`,
  watched_on,
  rating: null,
  note: null,
  created_at: `${watched_on}T20:00:00Z`,
  ...o,
})
const fatti = (o: Partial<TitleFacts>): TitleFacts => ({ genres: [], directors: [], cast: [], runtime: null, year: null, episodes: null, ...o })

const DIARIO = [
  visione(348, 'Alien', '2026-01-10', { rating: 5 }),
  visione(679, 'Aliens', '2026-03-02', { rating: 4 }),
  visione(348, 'Alien', '2026-03-20', { rating: 5 }),
  visione(78, 'Blade Runner', '2026-11-28', { rating: 5 }),
  visione(126308, 'Shōgun', '2026-04-01', { media_type: 'tv' }),
  visione(1091, 'La cosa', '2025-10-31', { rating: 3 }),
  visione(1091, 'La cosa', '2026-10-31'),
]
const EPISODI = [
  { tv: 126308, quando: '2026-03-30T21:00:00Z' },
  { tv: 126308, quando: '2026-04-01T21:00:00Z' },
  { tv: 126308, quando: '2025-12-30T12:00:00Z' },
]
const FATTI = new Map([
  ['movie-348', fatti({ runtime: 117, directors: ['Ridley Scott'], cast: ['Sigourney Weaver', 'Tom Skerritt'], genres: ['Horror', 'Fantascienza'] })],
  ['movie-679', fatti({ runtime: 137, directors: ['James Cameron'], cast: ['Sigourney Weaver'], genres: ['Azione', 'Fantascienza'] })],
  ['movie-78', fatti({ runtime: 117, directors: ['Ridley Scott'], cast: ['Harrison Ford'], genres: ['Fantascienza'] })],
  ['tv-126308', fatti({ runtime: 60, genres: ['Dramma'] })],
])

describe('anniConVisioni', () => {
  it('dal diario e dagli episodi, dal più recente', () => {
    expect(anniConVisioni(DIARIO, EPISODI)).toEqual([2026, 2025])
  })
})

describe('riepilogoArchivio', () => {
  const r = riepilogoArchivio(DIARIO, EPISODI, 2026, FATTI)

  it('visioni, titoli diversi, serie ed episodi dell’anno', () => {
    expect(r.visioni).toBe(6)
    expect(r.film).toBe(4) // Alien, Aliens, Blade Runner, La cosa
    expect(r.serie).toBe(1)
    expect(r.episodi).toBe(2)
  })

  it('le ore: ogni visione di un film per la sua durata, ogni episodio per il suo', () => {
    expect(r.ore).toBe(Math.round((117 * 2 + 137 + 117 + 2 * 60) / 60))
  })

  it('il regista e l’attore di più titoli, il genere più visto', () => {
    expect(r.regista).toEqual({ nome: 'Ridley Scott', titoli: 2 })
    expect(r.attore).toEqual({ nome: 'Sigourney Weaver', titoli: 2 })
    expect(r.genere).toEqual({ nome: 'Fantascienza', titoli: 3 })
  })

  it('voto medio, i titoli col voto più alto (una volta) e i rivisti', () => {
    expect(r.votoMedio).toBe(4.8)
    expect(r.capolavori.map((c) => c.titolo)).toEqual(['Alien', 'Blade Runner'])
    // Alien due volte quest'anno, La cosa già vista l'anno scorso.
    expect(r.rivisti).toBe(2)
  })

  it('il mese più pieno, il primo e l’ultimo', () => {
    expect(r.mese).toEqual({ mese: 2, visioni: 2 })
    expect(r.primo).toMatchObject({ titolo: 'Alien', data: '2026-01-10' })
    expect(r.ultimo).toMatchObject({ titolo: 'Blade Runner', data: '2026-11-28' })
  })

  it('senza fatti in cache niente nomi né ore, ma i numeri sì; uno a testa non fa un preferito', () => {
    const vuoto = riepilogoArchivio(DIARIO, EPISODI, 2026)
    expect(vuoto.visioni).toBe(6)
    expect(vuoto.ore).toBe(0)
    expect(vuoto.regista).toBeNull()
    expect(riepilogoArchivio([visione(1, 'Uno', '2024-01-01')], [], 2024, new Map([['movie-1', fatti({ directors: ['Qualcuno'] })]])).regista).toBeNull()
  })

  it('al più una parete di locandine, una per titolo', () => {
    const tanti = Array.from({ length: 30 }, (_, i) => visione(1000 + i, `Film ${i}`, '2026-06-01'))
    expect(riepilogoArchivio(tanti, [], 2026).locandine).toHaveLength(MAX_LOCANDINE)
    expect(r.locandine.map((l) => l.titolo)).toEqual(['Alien', 'Aliens', 'Shōgun', 'La cosa', 'Blade Runner'])
  })
})
