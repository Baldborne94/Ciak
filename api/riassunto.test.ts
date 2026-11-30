import { describe, it, expect } from 'vitest'
import { MAX_EPISODI, MAX_TRAMA, promptRiassunto, pulisciRichiesta } from './riassunto'

const ep = (stagione: number, episodio: number, trama = `Trama ${stagione}x${episodio}`) => ({ stagione, episodio, titolo: `Titolo ${episodio}`, trama })

describe('pulisciRichiesta', () => {
  it('tiene solo gli episodi prima di quello da vedere: gli altri sarebbero anticipazioni', () => {
    const r = pulisciRichiesta({ serie: 'Shōgun', stagione: 1, episodio: 3, episodi: [ep(1, 1), ep(1, 2), ep(1, 3), ep(1, 4)] })
    expect(r?.episodi.map((e) => e.episodio)).toEqual([1, 2])
  })

  it('taglia ciò che è troppo, e scarta trame vuote e numeri finti', () => {
    const tanti = Array.from({ length: 60 }, (_, i) => ep(1, i + 1, 'x'.repeat(5000)))
    const r = pulisciRichiesta({ serie: 'Lunga', stagione: 2, episodio: 1, episodi: [...tanti, { stagione: 1, episodio: 'tre' as unknown as number, titolo: '', trama: 'no' }, ep(1, 99, '  ')] })
    expect(r?.episodi).toHaveLength(MAX_EPISODI)
    expect(r?.episodi[0].trama).toHaveLength(MAX_TRAMA)
    expect(r?.episodi.at(-1)?.episodio).toBe(60)
  })

  it('senza serie, numeri o trame non c’è niente da chiedere', () => {
    expect(pulisciRichiesta({ stagione: 1, episodio: 2, episodi: [ep(1, 1)] })).toBeNull()
    expect(pulisciRichiesta({ serie: 'X', stagione: 0, episodio: 2, episodi: [ep(1, 1)] })).toBeNull()
    expect(pulisciRichiesta({ serie: 'X', stagione: 1, episodio: 1, episodi: [ep(1, 1)] })).toBeNull()
  })
})

describe('promptRiassunto', () => {
  it('dice cosa si sta per vedere e le trame in ordine, con episodio e titolo', () => {
    const p = promptRiassunto({ serie: 'Shōgun', stagione: 1, episodio: 3, episodi: [ep(1, 1), ep(1, 2)] })
    expect(p).toContain('Serie: Shōgun')
    expect(p).toContain('stagione 1, episodio 3')
    expect(p).toContain('S1E1 «Titolo 1»: Trama 1x1\nS1E2 «Titolo 2»: Trama 1x2')
  })
})
