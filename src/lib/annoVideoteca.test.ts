import { describe, it, expect } from 'vitest'
import { anniConVisioni, MAX_LOCANDINE, riepilogoAnno } from './annoVideoteca'
import type { VoceStreaming } from './streaming'
import type { TitleFacts } from './types'

// A mezzogiorno: il giorno è lo stesso in ogni fuso in cui girano i test.
const riga = (o: Partial<VoceStreaming> & { drive_file_id: string }): VoceStreaming => ({
  nome_file: null,
  tmdb_id: null,
  media_type: null,
  titolo: null,
  poster_path: null,
  stagione: null,
  episodio: null,
  abbinato_a_mano: false,
  posizione: 0,
  durata: null,
  secondi_visti: 0,
  visto_il: null,
  ...o,
})
const film = (id: string, titolo: string, quando: string, tmdb: number, durata = 6000) =>
  riga({ drive_file_id: id, titolo, media_type: 'movie', tmdb_id: tmdb, durata, visto_il: `${quando}T12:00:00`, poster_path: `/${id}.jpg` })
const episodio = (id: string, n: number, quando: string) =>
  riga({ drive_file_id: id, titolo: 'Shōgun', media_type: 'tv', tmdb_id: 126308, stagione: 1, episodio: n, durata: 3600, visto_il: `${quando}T12:00:00`, poster_path: '/shogun.jpg' })

const fatti = (genres: string[]): TitleFacts => ({ genres, directors: [], cast: [], runtime: null, year: null, episodes: null })

const RIGHE = [
  film('a', 'Song of the Sea', '2026-01-10', 1),
  film('b', 'Alien', '2026-03-05', 2),
  episodio('e1', 1, '2026-03-20'),
  episodio('e2', 2, '2026-03-20'),
  episodio('e3', 3, '2026-03-20'),
  film('c', 'Aliens', '2026-11-28', 3, 8000),
  film('vecchio', 'Wolfwalkers', '2025-12-31', 4),
  // Cominciato e lasciato a metà quest'anno: conta nelle ore, non nei finiti.
  riga({ drive_file_id: 'meta', titolo: 'Kells', secondi_visti: 1800, updated_at: '2026-06-01T12:00:00' }),
]

describe('anniConVisioni', () => {
  it('gli anni in cui si è finito qualcosa, dal più recente', () => {
    expect(anniConVisioni(RIGHE)).toEqual([2026, 2025])
  })
})

describe('riepilogoAnno', () => {
  const r = riepilogoAnno(RIGHE, 2026, new Map([['movie-1', fatti(['Animazione', 'Fantasy'])], ['movie-2', fatti(['Horror', 'Fantascienza'])], ['movie-3', fatti(['Fantascienza', 'Azione'])]]))

  it('conta film ed episodi finiti quell’anno, e le ore con ciò che è a metà', () => {
    expect(r.film).toBe(3)
    expect(r.episodi).toBe(3)
    // 6000 + 6000 + 3×3600 + 8000 + 1800 secondi
    expect(r.ore).toBe(Math.round((6000 + 6000 + 3 * 3600 + 8000 + 1800) / 3600))
  })

  it('la serie più vista, il mese più pieno e il giorno più lungo', () => {
    expect(r.serie).toEqual({ titolo: 'Shōgun', poster: '/shogun.jpg', episodi: 3 })
    expect(r.mese).toEqual({ mese: 2, finiti: 4 })
    expect(r.giornoPiuLungo).toEqual({ data: '2026-03-20', titoli: 3, minuti: 180 })
  })

  it('il genere per titolo, primo e ultimo, e le locandine una per titolo', () => {
    expect(r.genere).toEqual({ nome: 'Fantascienza', titoli: 2 })
    expect(r.primo).toEqual({ titolo: 'Song of the Sea', data: '2026-01-10' })
    expect(r.ultimo).toEqual({ titolo: 'Aliens', data: '2026-11-28' })
    expect(r.locandine.map((l) => l.titolo)).toEqual(['Song of the Sea', 'Alien', 'Shōgun', 'Aliens'])
  })

  it('un anno con un titolo solo: niente giorno più lungo né «ultimo» uguale al primo', () => {
    const solo = riepilogoAnno(RIGHE, 2025)
    expect(solo.film).toBe(1)
    expect(solo.giornoPiuLungo).toBeNull()
    expect(solo.ultimo).toBeNull()
    expect(solo.genere).toBeNull()
  })

  it('al più una parete di locandine', () => {
    const tanti = Array.from({ length: 20 }, (_, i) => film(`f${i}`, `Film ${i}`, '2026-05-01', 100 + i))
    expect(riepilogoAnno(tanti, 2026).locandine).toHaveLength(MAX_LOCANDINE)
  })
})
