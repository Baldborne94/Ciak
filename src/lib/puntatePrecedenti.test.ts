import { describe, it, expect, beforeEach } from 'vitest'
import { episodiPrecedenti, haPuntatePrecedenti, MAX_EPISODI, riassuntoSalvato, salvaRiassunto, stagioniDaChiedere } from './puntatePrecedenti'

const ep = (n: number, overview = `Trama ${n}`) => ({ episodeNumber: n, name: `Ep ${n}`, overview })

describe('stagioniDaChiedere', () => {
  it('la stagione in corso e le due prima, non tutte', () => {
    expect(stagioniDaChiedere(1)).toEqual([1])
    expect(stagioniDaChiedere(2)).toEqual([1, 2])
    expect(stagioniDaChiedere(7)).toEqual([5, 6, 7])
  })
})

describe('episodiPrecedenti', () => {
  it('solo quelli prima, con una trama, senza gli speciali, in ordine', () => {
    const r = episodiPrecedenti(
      [
        { numero: 2, episodi: [ep(1), ep(2), ep(3)] },
        { numero: 0, episodi: [ep(1)] },
        { numero: 1, episodi: [ep(2), ep(1), ep(3, '  ')] },
      ],
      2,
      2,
    )
    expect(r.map((e) => `${e.stagione}x${e.episodio}`)).toEqual(['1x1', '1x2', '2x1'])
    expect(r[0]).toEqual({ stagione: 1, episodio: 1, titolo: 'Ep 1', trama: 'Trama 1' })
  })

  it('al più gli ultimi MAX_EPISODI', () => {
    const r = episodiPrecedenti([{ numero: 1, episodi: Array.from({ length: 80 }, (_, i) => ep(i + 1)) }], 1, 80)
    expect(r).toHaveLength(MAX_EPISODI)
    expect(r.at(-1)?.episodio).toBe(79)
  })
})

describe('haPuntatePrecedenti', () => {
  const v = { media_type: 'tv', tmdb_id: 1, stagione: 1, episodio: 2 }
  it('una serie riconosciuta, non al primo episodio', () => {
    expect(haPuntatePrecedenti(v)).toBe(true)
    expect(haPuntatePrecedenti({ ...v, stagione: 2, episodio: 1 })).toBe(true)
    expect(haPuntatePrecedenti({ ...v, episodio: 1 })).toBe(false)
    expect(haPuntatePrecedenti({ ...v, media_type: 'movie' })).toBe(false)
    expect(haPuntatePrecedenti({ ...v, tmdb_id: null })).toBe(false)
    expect(haPuntatePrecedenti({ ...v, stagione: 0 })).toBe(false)
    expect(haPuntatePrecedenti(null)).toBe(false)
  })
})

describe('riassunto salvato', () => {
  const memoria = new Map<string, string>()
  beforeEach(() => {
    memoria.clear()
    globalThis.localStorage = {
      getItem: (k: string) => memoria.get(k) ?? null,
      setItem: (k: string, v: string) => void memoria.set(k, v),
    } as Storage
  })
  it('si ritrova per serie, stagione ed episodio', () => {
    salvaRiassunto(126308, 1, 3, 'Fin qui…')
    expect(riassuntoSalvato(126308, 1, 3)).toBe('Fin qui…')
    expect(riassuntoSalvato(126308, 1, 4)).toBeNull()
    expect([...memoria.keys()][0]).toMatch(/^ciak:riassunto:/)
  })
})
