import { expect, test, vi } from 'vitest'
import { catalogo, cerca } from './catalogo'
import type { VideoFile } from '../fileVideo'
import type { VoceStreaming } from '../streaming'
test('per Oz senza l’elenco delle librerie usa l’anno di Jellyfin solo in mancanza di altre date', () => {
  const video = [
    { id: 'uno', name: 'Oz.S01E01.mkv', cartella: 'S01', annoProduzione: 1997 },
    { id: 'due', name: 'Oz.S01E02.mkv', cartella: 'S01', serie: 'Oz (1997)', annoProduzione: 2008 },
  ] as VideoFile[]
  const archivio = new Map(
    video.map((v) => [v.id, { media_type: 'tv', tmdb_id: 3322, titolo: 'Oz' } as VoceStreaming]),
  )
  expect(catalogo(video, archivio).map((f) => f.supporto)).toEqual(['DVD', 'DVD'])
})

test('Oz S01E01 non confonde il primo episodio con il decimo o Oz con Ozark', () => {
  const film = ['Oz · S1E1', 'Oz · S1E10', 'Ozark · S1E1'].map((titolo, i) => ({
    titolo,
    id: String(i),
    file: titolo + '.mkv',
    poster: null,
  }))
  expect(cerca(film, 'Oz S01E01').map((f) => f.id)).toEqual(['0'])
})

test('lo scaffale conserva gli episodi e distingue copie dello stesso titolo', () => {
  const v = ['Serie.S01E02.mkv', 'Serie.S01E02.BluRay.mkv'].map((name, i) => ({
    name,
    id: String(i),
    serie: 'Serie (1995)',
  })) as VideoFile[]
  const archivio = new Map(
    v.map((f) => [
      f.id,
      { media_type: 'tv', tmdb_id: 8, stagione: 1, episodio: 2, titolo: 'Serie' } as VoceStreaming,
    ]),
  )
  const elenco = catalogo(v, archivio)
  expect(elenco.map((f) => [f.id, f.titolo, f.supporto])).toEqual([
    ['0', 'Serie · S1E2', 'VHS'],
    ['1', 'Serie · S1E2', 'Blu-ray'],
  ])
})

test('usa la scheda del tipo giusto in assenza di anno e senza confondere le edizioni', () => {
  vi.stubGlobal('localStorage', {
    getItem: () =>
      JSON.stringify({
        'movie-4': { genres: [], directors: [], year: 2001 },
        'tv-4': { genres: [], directors: [], year: 2013 },
      }),
  })
  try {
    const elenco = catalogo(
      [{ id: 'uno', name: 'Titolo.mkv' } as VideoFile],
      new Map([['uno', { media_type: 'movie', tmdb_id: 4 } as VoceStreaming]]),
    )
    expect(elenco[0]).toMatchObject({ anno: 2001, supporto: 'DVD' })
  } finally {
    vi.unstubAllGlobals()
  }
})

vi.mock('../tmdb', () => ({ posterUrl: () => null }))

test('mantiene le edizioni presenti su disco e include le serie e scarta video online e abbinamenti obsoleti', () => {
  const video = ['b', 'a', 'serie', 'online', 'ignoto'].map((id) => ({
    id,
    name: id + '.mkv',
    categoria: id === 'online' ? 'YouTube' : null,
  })) as VideoFile[]
  const archivio = new Map(
    ['a', 'b', 'serie', 'online', 'rimosso'].map((id) => [
      id,
      { titolo: 'Film', tmdb_id: 8, media_type: id === 'serie' ? 'tv' : 'movie' } as VoceStreaming,
    ]),
  )
  expect(catalogo(video, archivio).map((f) => f.file)).toEqual(['a.mkv', 'b.mkv', 'serie.mkv'])
})

test('trova anche gli episodi oltre la prima corsia per file, numero e supporto', () => {
  const v = Array.from({ length: 721 }, (_, i) => ({ id: String(i), name: i + '.mp4' })) as VideoFile[]
  v[720] = { id: '720', name: 'Breaking.Bad.S05E09.Blood.Money.BluRay.mkv' } as VideoFile
  const archivio = new Map(
    v.map((f, i) => [
      f.id,
      {
        media_type: i === 720 ? 'tv' : 'movie',
        titolo: i === 720 ? 'Breaking Bad' : 'A' + i,
        stagione: 5,
        episodio: 9,
        tmdb_id: 8,
      } as VoceStreaming,
    ]),
  )
  const elenco = catalogo(v, archivio)
  expect(elenco[720].episodio).toBe('S5E9')
  for (const q of ['Blood Money', 'Breaking bad s05e09', 'S5E9 Blu-ray'])
    expect(cerca(elenco, q)).toEqual([elenco[720]])
  expect(cerca(elenco, '')).toBe(elenco)
})
