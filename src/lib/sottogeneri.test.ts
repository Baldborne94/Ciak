import { describe, it, expect } from 'vitest'
import { proposteSottogeneri, sottogenereAutomatico, sottogenereDi } from './sottogeneri'
import { PAROLE_SOTTOGENERI } from './subgenres'

// Il sottogenere di un titolo: dalle parole chiave di TMDB dentro il suo
// genere, o scelto a mano, che vince.

const HORROR = 27
const THRILLER = 53
const AZIONE = 28

describe('sottogeneri', () => {
  it('dalle parole chiave di TMDB, dentro il genere: il primo della lista curata che nominano', () => {
    expect(sottogenereAutomatico(HORROR, ['small town', 'zombie', 'slasher'])).toBe('Slasher')
    // Una parola chiave di un altro genere non conta: «heist» è di Thriller, non di Horror.
    expect(sottogenereAutomatico(HORROR, ['heist'])).toBeNull()
    expect(sottogenereAutomatico(THRILLER, ['heist'])).toBe('Rapina')
    // TMDB le manda come vuole: le maiuscole non contano.
    expect(sottogenereAutomatico(HORROR, ['Haunted House'])).toBe('Casa infestata')
    expect(sottogenereAutomatico(HORROR, [])).toBeNull()
    expect(sottogenereAutomatico(HORROR, undefined)).toBeNull()
  })

  it('quello scelto a mano vince, anche se non è fra quelli curati', () => {
    expect(sottogenereDi({ sottogenere: 'Giallo all’italiana', parole: ['slasher'] }, HORROR)).toBe('Giallo all’italiana')
    expect(sottogenereDi({ sottogenere: '  ', parole: ['slasher'] }, HORROR)).toBe('Slasher')
    expect(sottogenereDi({ parole: ['slasher'] }, undefined)).toBeNull()
  })

  it('fra cosa scegliere: i sottogeneri dei generi del titolo, senza doppioni', () => {
    const proposte = proposteSottogeneri([AZIONE, THRILLER])
    expect(proposte).toContain('Arti marziali')
    expect(proposte).toContain('Serial killer')
    expect(proposte.filter((p) => p === 'Spionaggio')).toHaveLength(1)
    expect(proposteSottogeneri([999])).toEqual([])
  })

  it('delle parole chiave di un titolo si tengono solo quelle che dicono un sottogenere', () => {
    expect(PAROLE_SOTTOGENERI.has('slasher')).toBe(true)
    expect(PAROLE_SOTTOGENERI.has('spaghetti western')).toBe(true)
    expect(PAROLE_SOTTOGENERI.has('feudal japan')).toBe(false)
  })
})
