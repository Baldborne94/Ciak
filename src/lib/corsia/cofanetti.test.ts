import { expect, test } from 'vitest'
import { cofanetti, cercaCofanetti, stagione } from './cofanetti'
import type { FilmCorsia } from './catalogo'

const base: FilmCorsia = {
  id: 'a',
  titolo: 'Alien',
  file: 'Alien.mkv',
  poster: null,
  chiave: 'movie-1',
  anno: 1979,
}
const serie = {
  ...base,
  serie: 'Breaking Bad',
  chiave: 'tv-1',
  stagione: 5,
  numero: 9,
  titolo: 'Breaking Bad · S5E9',
  file: 'Blood.Money.mkv',
}
test('un cofanetto per serie anche con speciali, copie e stagioni mancanti', () => {
  const dischi = [
    { ...serie, id: 'e' },
    { ...serie, id: 'f' },
    { ...serie, id: 'p', stagione: 1, numero: 1, titolo: 'Breaking Bad · S1E1', file: 'Pilot' },
    { ...serie, id: 's', stagione: 0, file: 'Speciale' },
    { ...serie, id: 'u', stagione: null, file: 'Extra' },
  ]
  const scaffale = cofanetti([base, ...dischi], new Map(), [], new Map())
  expect(scaffale).toHaveLength(2)
  const [box] = cercaCofanetti(scaffale, 'Blood Money')
  const c = box.cofanetto!
  expect(c.dischi.map((d) => d.id)).toEqual(['s', 'p', 'e', 'f', 'u'])
  expect(c.dischi[c.selezione].id).toBe('e')
  expect(c.dischi.map(stagione)).toEqual([
    'Speciali',
    'Stagione 1',
    'Stagione 5',
    'Stagione 5',
    'Senza stagione',
  ])
  expect(cercaCofanetti(scaffale, 'S01E01')[0].cofanetto?.selezione).toBe(1)
})
test('la saga conserva file e formati in ordine di uscita e si trova anche per capitolo', () => {
  const saga = { id: 1, name: 'Alien Collection', posterPath: null }
  const scaffale = cofanetti(
    [{ ...base, id: 'b', anno: 1986, titolo: 'Aliens', chiave: 'movie-2', supporto: 'DVD' }, base],
    new Map([
      ['movie-1', saga],
      ['movie-2', saga],
    ]),
    [],
    new Map(),
  )
  expect(scaffale).toHaveLength(1)
  const c = cercaCofanetti(scaffale, 'Aliens')[0].cofanetto!
  expect(c.dischi.map((d) => d.id)).toEqual(['a', 'b'])
  expect(c.dischi[c.selezione].supporto).toBe('DVD')
})
