import { describe, it, expect } from 'vitest'
import { consiglia, durataLeggibile, maratonaDi, pesiGeneri } from './commesso'
import { custodia } from './negozioProva'
import type { UserTitle } from './types'

// Il commesso: solo ciò che è da vedere, che sta nel tempo che si ha e
// nell'umore scelto; prima ciò che si è cominciato, poi ciò che somiglia ai
// tuoi gusti. E dice perché.

const HORROR = 27
const COMMEDIA = 35
const DRAMMA = 18
const nomiGeneri = new Map([
  [HORROR, 'Horror'],
  [COMMEDIA, 'Commedia'],
  [DRAMMA, 'Dramma'],
])
const giorno = '2026-11-30'

const titolo = (genre_ids: number[], campi: Partial<UserTitle>) => ({ genre_ids, is_favorite: false, personal_rating: null, status: 'watched' as const, ...campi })

describe('pesiGeneri', () => {
  it('un preferito conta più di un voto alto, un voto basso conta contro', () => {
    const pesi = pesiGeneri([titolo([HORROR], { is_favorite: true, personal_rating: 5 }), titolo([COMMEDIA], { personal_rating: 2 }), titolo([DRAMMA], { personal_rating: 4 })])
    expect(pesi.get(HORROR)).toBe(5.5)
    expect(pesi.get(DRAMMA)).toBe(2.5)
    expect(pesi.get(COMMEDIA)).toBe(-0.5)
  })
})

describe('consiglia', () => {
  const pesi = new Map([
    [HORROR, 5],
    [COMMEDIA, -1],
  ])
  const scaffali = [
    custodia('La cosa', { generi: [HORROR], durata: 109 }),
    custodia('Una commedia', { generi: [COMMEDIA], durata: 95 }),
    custodia('Lungo', { generi: [HORROR], durata: 180 }),
    custodia('Senza durata', { generi: [HORROR] }),
    custodia('Già visto', { generi: [HORROR], durata: 90 }, { stato: 'visto' }),
    custodia('A metà', { generi: [DRAMMA], durata: 120 }, { stato: 'riprendi' }),
  ]
  const titoli = (p: { custodia: { titolo: string } }[]) => p.map((x) => x.custodia.titolo)

  it('prima ciò che hai lasciato a metà, poi ciò che somiglia ai tuoi gusti; mai il già visto', () => {
    const proposte = consiglia(scaffali, { minuti: null, umore: null }, pesi, { nomiGeneri, giorno })
    expect(titoli(proposte).slice(0, 2)).toEqual(['A metà', expect.stringMatching(/La cosa|Lungo|Senza durata/)])
    expect(titoli(proposte)).not.toContain('Già visto')
    expect(titoli(proposte).at(-1)).toBe('Una commedia')
  })

  it('sta nel tempo che hai (con qualche minuto di tolleranza); senza durata, col tempo contato, resta fuori', () => {
    expect(titoli(consiglia(scaffali, { minuti: 90, umore: null }, pesi, { nomiGeneri, giorno }))).toEqual(['Una commedia'])
    expect(titoli(consiglia(scaffali, { minuti: 120, umore: null }, pesi, { nomiGeneri, giorno }))).toEqual(['A metà', 'La cosa', 'Una commedia'])
  })

  it('l’umore sceglie i generi', () => {
    expect(titoli(consiglia(scaffali, { minuti: 120, umore: 'brividi' }, pesi, { nomiGeneri, giorno }))).toEqual(['La cosa'])
    expect(titoli(consiglia(scaffali, { minuti: null, umore: 'ridere' }, pesi, { nomiGeneri, giorno }))).toEqual(['Una commedia'])
  })

  it('dice perché: a metà, il genere che ti piace, la durata', () => {
    const [aMeta, laCosa] = consiglia(scaffali, { minuti: 120, umore: null }, pesi, { nomiGeneri, giorno })
    expect(aMeta.perche).toEqual(['L’avevi lasciato a metà', 'Dura 2 h'])
    expect(laCosa.perche).toEqual(['Ti piace il genere Horror', 'Dura 1 h 49 min'])
  })

  it('la durata in parole', () => {
    expect(durataLeggibile(45)).toBe('45 min')
    expect(durataLeggibile(120)).toBe('2 h')
    expect(durataLeggibile(95)).toBe('1 h 35 min')
  })
})

describe('la maratona', () => {
  const nomiGeneri = new Map<number, string>()
  const giorno = '2026-11-30'
  const serie = custodia('Shōgun', { tipo: 'serie', generi: [18], durata: 58, rimasti: 8 }, { episodio: 'S1E3' })
  const dischi = ['Alien', 'Aliens', 'Alien³'].map((t, i) => custodia(t, {}, { stato: i === 0 ? 'visto' : 'nuovo' }).disco)
  const saga = custodia('Alien', { tipo: 'cofanetto', generi: [27], dischi, disco: dischi[1], durata: 137, durate: [117, 137, 114] })
  const film = custodia('Dune', { generi: [878], durata: 155 })

  it('una serie: quanti episodi stanno nel tempo; senza tempo contato, tutti quelli che restano', () => {
    expect(maratonaDi(serie, 240)).toEqual({ quanti: 4, minuti: 232 })
    expect(maratonaDi(serie, null)).toEqual({ quanti: 8, minuti: 464 })
    // Uno solo non è una maratona.
    expect(maratonaDi(serie, 90)).toBeNull()
  })

  it('un cofanetto: i film non visti da quello proposto in avanti, finché stanno nel tempo', () => {
    expect(maratonaDi(saga, 255)).toEqual({ quanti: 2, minuti: 251, film: ['Aliens', 'Alien³'] })
    expect(maratonaDi(saga, 200)).toBeNull()
  })

  it('un film solo non fa maratona; il commesso propone solo ciò che la fa, e dice quanti e quanto', () => {
    expect(maratonaDi(film, null)).toBeNull()
    const proposte = consiglia([serie, saga, film], { minuti: null, umore: null, maratona: true }, new Map(), { nomiGeneri, giorno })
    expect(proposte.map((p) => p.custodia.titolo).sort()).toEqual(['Alien', 'Shōgun'])
    expect(proposte.find((p) => p.custodia.titolo === 'Shōgun')?.perche[0]).toBe('Maratona: 8 episodi, da S1E3 · 7 h 44 min')
    expect(proposte.find((p) => p.custodia.titolo === 'Alien')?.perche[0]).toBe('Maratona: Aliens, Alien³ · 4 h 11 min')
  })
})

