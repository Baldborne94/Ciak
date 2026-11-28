import { describe, it, expect } from 'vitest'
import { senzaEpisodio } from './riconoscimento'

// Dopo «Scegli il titolo»: quanti file sono della serie scelta ma non dicono
// che episodio sono, e restano quindi fra gli «Altri episodi».
describe('senzaEpisodio', () => {
  it('conta i file di una serie senza numero d’episodio', () => {
    const salvati = new Map([
      ['a', { media_type: 'tv' as const, stagione: 1, episodio: 2 }],
      ['b', { media_type: 'tv' as const, stagione: 1, episodio: null }],
      ['c', { media_type: 'tv' as const, stagione: null, episodio: null }],
    ])
    expect(senzaEpisodio(salvati)).toBe(2)
  })

  it('un film non ha episodi: non conta', () => {
    expect(senzaEpisodio(new Map([['f', { media_type: 'movie' as const, stagione: null, episodio: null }]]))).toBe(0)
  })
})
