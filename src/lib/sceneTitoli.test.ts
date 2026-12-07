import { describe, it, expect } from 'vitest'
import { CHIAVE_SCENE, chiaveScena, ricordaScene, sceneRicordate } from './sceneTitoli'

function archivio(iniziale: Record<string, string> = {}) {
  const dati = { ...iniziale }
  return { dati, getItem: (k: string) => dati[k] ?? null, setItem: (k: string, v: string) => void (dati[k] = v) }
}

const GIORNO = 24 * 3600 * 1000

describe('le scene dei titoli ricordate sul dispositivo', () => {
  it('ciò che si ricorda si rilegge, e solo per le chiavi chieste', () => {
    const a = archivio()
    ricordaScene(new Map([['movie-348', { immagine: '/b.jpg', logo: '/l.png', voto: 8.2 }], ['tv-1', { immagine: null, logo: null, voto: null }]]), 1000, a)
    expect(sceneRicordate(['movie-348', 'movie-9'], 2000, a)).toEqual(new Map([['movie-348', { immagine: '/b.jpg', logo: '/l.png', voto: 8.2 }]]))
    // Anche «niente logo» è una risposta: non si richiede a ogni apertura.
    expect(sceneRicordate(['tv-1'], 2000, a).get('tv-1')).toEqual({ immagine: null, logo: null, voto: null })
  })

  it('dopo un mese si richiede: TMDB i loghi li aggiunge col tempo', () => {
    const a = archivio()
    ricordaScene(new Map([['movie-348', { immagine: '/b.jpg', logo: null, voto: null }]]), 0, a)
    expect(sceneRicordate(['movie-348'], 29 * GIORNO, a).size).toBe(1)
    expect(sceneRicordate(['movie-348'], 31 * GIORNO, a).size).toBe(0)
  })

  it('un contenuto illeggibile, o di un’altra forma, vale come niente', () => {
    expect(sceneRicordate(['movie-348'], 0, archivio({ [CHIAVE_SCENE]: '{rotto' })).size).toBe(0)
    expect(sceneRicordate(['movie-348'], 0, archivio({ [CHIAVE_SCENE]: JSON.stringify({ 'movie-348': 'vecchio' }) })).size).toBe(0)
    expect(sceneRicordate(['movie-348'], 0, null).size).toBe(0)
  })

  it('con lo spazio finito non si rompe niente', () => {
    const pieno = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
    expect(() => ricordaScene(new Map([['movie-1', { immagine: null, logo: null, voto: null }]]), 0, pieno)).not.toThrow()
  })
})

describe('chiaveScena', () => {
  const disco = { chiave: 'movie-679' }
  it('di un film o di una serie, il suo titolo', () => {
    expect(chiaveScena({ tipo: 'film', chiavi: ['movie-348'], disco })).toBe('movie-348')
    expect(chiaveScena({ tipo: 'serie', chiavi: ['tv-1399'], disco: {} })).toBe('tv-1399')
  })
  it('di un cofanetto, il film che propone; di un film in più parti, il film', () => {
    expect(chiaveScena({ tipo: 'cofanetto', chiavi: ['movie-348', 'movie-679'], disco })).toBe('movie-679')
    expect(chiaveScena({ tipo: 'cofanetto', parti: true, chiavi: ['movie-348'], disco: {} })).toBe('movie-348')
  })
  it('senza un titolo riconosciuto, niente', () => {
    expect(chiaveScena({ tipo: 'film', chiavi: [], disco: {} })).toBeUndefined()
    expect(chiaveScena({ tipo: 'cofanetto', chiavi: [], disco: {} })).toBeUndefined()
  })
})
