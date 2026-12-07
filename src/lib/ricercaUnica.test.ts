import { describe, it, expect } from 'vitest'
import { nelCatalogo, nellaVideoteca, nellArchivio, nellePagine, PAGINE_MOSTRATE, PER_GRUPPO, punteggio } from './ricercaUnica'
import type { VoceStreaming } from './streaming'
import type { MediaItem, UserTitle } from './types'

const voce = (o: Partial<VoceStreaming>): VoceStreaming => ({
  drive_file_id: 'loc-x',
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
const titolo = (o: Partial<UserTitle>): UserTitle => ({
  id: 't',
  user_id: 'u',
  tmdb_id: 1,
  media_type: 'movie',
  title: 'Titolo',
  poster_path: null,
  status: 'watched',
  is_favorite: false,
  personal_rating: null,
  notes: null,
  watched_at: null,
  genre_ids: [],
  rewatch: false,
  created_at: '',
  updated_at: '',
  ...o,
})

describe('punteggio', () => {
  it('prima chi comincia così, poi chi la contiene; senza accenti', () => {
    expect(punteggio('Shōgun', 'shog')).toBe(2)
    expect(punteggio('Il trono di spade', 'trono')).toBe(1)
    expect(punteggio('Alien', 'zzz')).toBe(0)
    expect(punteggio('Alien', '  ')).toBe(0)
  })
})

describe('nellaVideoteca', () => {
  it('un film parte, una serie si prende dalla cineteca; una volta per titolo, solo i riconosciuti', () => {
    const r = nellaVideoteca(
      [
        voce({ drive_file_id: 'loc-a', tmdb_id: 348, media_type: 'movie', titolo: 'Alien' }),
        voce({ drive_file_id: 'loc-s1', tmdb_id: 9, media_type: 'tv', titolo: 'Aliens in America' }),
        voce({ drive_file_id: 'loc-s2', tmdb_id: 9, media_type: 'tv', titolo: 'Aliens in America' }),
        voce({ drive_file_id: 'loc-n', nome_file: 'alien.mkv' }),
      ],
      'alien',
    )
    expect(r.map((x) => [x.titolo, x.azione, x.href])).toEqual([
      ['Alien', '▶ Guarda', '/streaming/loc-a'],
      ['Aliens in America', '🎞️ Prendila', '/streaming/cineteca?prendi=tv-9'],
    ])
  })
})

describe('nellArchivio', () => {
  it('stato, voto e preferito; anime e cartoni aprono la scheda della serie', () => {
    const r = nellArchivio([titolo({ title: 'Akira', media_type: 'anime', tmdb_id: 149, personal_rating: 4.5, is_favorite: true })], 'aki')
    expect(r).toEqual([{ chiave: 'tv-149', titolo: 'Akira', sotto: 'Visto · ★ 4,5 · ♥', poster: null, azione: 'Apri la scheda', href: '/title/tv/149' }])
  })
  it('al più qualche risultato', () => {
    const tanti = Array.from({ length: 20 }, (_, i) => titolo({ tmdb_id: i, title: `Alien ${i}` }))
    expect(nellArchivio(tanti, 'alien')).toHaveLength(PER_GRUPPO)
  })
})

describe('nelCatalogo', () => {
  it('senza ciò che è già trovato sopra', () => {
    const m = (id: number, title: string): MediaItem => ({ id, mediaType: 'movie', title, originalTitle: null, overview: '', posterPath: null, backdropPath: null, releaseDate: '1979-05-25', voteAverage: 0, genreIds: [], originalLanguage: null })
    expect(nelCatalogo([m(348, 'Alien'), m(679, 'Aliens')], new Set(['movie-348'])).map((r) => [r.titolo, r.sotto, r.href])).toEqual([['Aliens', 'Film · 1979', '/title/movie/679']])
  })
})

describe('nellePagine', () => {
  const titoli = (q: string) => nellePagine(q).map((r) => r.titolo)

  it('trova una pagina per nome, e porta lì', () => {
    const [valigia] = nellePagine('valigia')
    expect(valigia).toMatchObject({ titolo: 'Prepara la valigia', href: '/streaming/valigia', icona: '🧳' })
    expect(titoli('statistiche')).toEqual(['Statistiche'])
  })

  it('e per le parole che si direbbero: «doppioni» è la Salute, «oscar» i Premi', () => {
    expect(titoli('doppioni')).toEqual(['Salute della videoteca'])
    expect(titoli('oscar')).toEqual(['Premi'])
    expect(titoli('jellyfin')).toEqual(['Impostazioni'])
    expect(titoli('4k')).toEqual(['Impostazioni'])
  })

  it('il nome conta più delle parole, e non si trovano pagine dentro altre parole', () => {
    expect(titoli('sala')[0]).toBe('Sala')
    expect(titoli('alien')).toEqual([])
    expect(titoli('s')).toEqual([])
  })

  it('al più PAGINE_MOSTRATE', () => {
    expect(nellePagine('il').length).toBeLessThanOrEqual(PAGINE_MOSTRATE)
  })
})
