import { expect, it } from 'vitest'
import { separaRisultati } from './ricercaVideoteca'
import { filtraVideoteca, type GruppoSerie, type RigaVideoteca } from './videoteca'

function riga(nome: string, titoli: string[] = [], file = nome): RigaVideoteca {
  return { nome, titoli, file, id: nome, anno: null, generi: [18], aggiunto: null, guardato: null }
}

const nomi = ['Breaking.Bad.S05E09.Blood.Money.1080p', 'Breaking Bad - S05E10 - Buried [1080p x265]']
const gruppo: GruppoSerie = {
  chiave: 'tv-1396', tmdb: 'tv-1396', titolo: 'Breaking Bad', cartella: 'breaking', posterPath: null,
  ids: ['9', '10'],
  episodi: nomi.map((nome, i) => ({
    nome, id: String(i + 9), file: nome + '.mkv', stagione: 5, episodio: i + 9,
    visto: false, posizione: 0, secondiVisti: 0, durata: null, guardato: null,
  })),
}
const serie = new Map([[gruppo.chiave, gruppo]])
const tv = { ...riga(gruppo.titolo, [], nomi.join(' ') + ' S5E9 S5E10'), id: gruppo.chiave }
const cerca = (query: string, genere: number | null = null) =>
  separaRisultati(filtraVideoteca([tv], { query, genere }), serie, query)

it('dà precedenza ai titoli visibili e ai film delle saghe, poi agli originali e infine ai file', () => {
  const film = riga('Blood Diamond', ['Blood Diamond'])
  const originale = riga('Il petroliere', ['There Will Be Blood'])
  const saga = { ...riga('Rambo'), filmSaga: ['First Blood'] }
  const file = riga('Mistero', [], 'Blood.avi')
  const risultati = separaRisultati([file, originale, tv, saga, film], serie, 'BLOOD')
  expect(risultati.sezioni.map((s) => s.righe)).toEqual([[saga, film], [originale], [file]])
  expect(risultati.episodi).toEqual([{ serie: gruppo.titolo, episodio: gruppo.episodi[0], titolo: 'Blood Money' }])
})

it('isola il singolo episodio anche per codice e rispetta il filtro di genere', () => {
  expect(cerca('blood').sezioni).toEqual([])
  expect(cerca('blood', 16).episodi).toEqual([])
  expect(cerca('S5E10').episodi.map((e) => e.titolo)).toEqual(['Buried'])
  expect(cerca('s05e09').episodi.map((e) => e.episodio.id)).toEqual(['9'])
})

it('non elenca tutta la stagione cercando la serie o svuotando la ricerca', () => {
  for (const q of ['breaking bad', '']) {
    expect(cerca(q).sezioni[0].righe).toEqual([tv])
    expect(cerca(q).episodi).toEqual([])
  }
})
