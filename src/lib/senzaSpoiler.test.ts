import { describe, expect, it } from 'vitest'
import { episodiNascosti } from './senzaSpoiler'

const ep = (n: number, o: { overview?: string; stillPath?: string | null } = {}) => ({
  episodeNumber: n,
  overview: o.overview ?? `Trama ${n}`,
  stillPath: o.stillPath === undefined ? `/still${n}.jpg` : o.stillPath,
})

const nessuno = new Set<string>()

describe('episodiNascosti', () => {
  it('nasconde gli episodi non visti, non quelli visti', () => {
    const nascosti = episodiNascosti([ep(1), ep(2), ep(3)], 1, {
      attivo: true,
      visti: new Set(['1-1']),
      rivelati: nessuno,
    })
    expect([...nascosti]).toEqual([2, 3])
  })

  it('a modalità spenta non nasconde niente', () => {
    expect(episodiNascosti([ep(1), ep(2)], 1, { attivo: false, visti: nessuno, rivelati: nessuno }).size).toBe(0)
  })

  it('un episodio rivelato a mano resta in chiaro', () => {
    const nascosti = episodiNascosti([ep(1), ep(2)], 2, { attivo: true, visti: nessuno, rivelati: new Set(['2-1']) })
    expect([...nascosti]).toEqual([2])
  })

  it('la chiave tiene conto della stagione: visto in S1 non vuol dire visto in S2', () => {
    const nascosti = episodiNascosti([ep(1)], 2, { attivo: true, visti: new Set(['1-1']), rivelati: nessuno })
    expect([...nascosti]).toEqual([1])
  })

  it('senza trama né fotogramma non c’è niente da nascondere', () => {
    const nascosti = episodiNascosti(
      [ep(1, { overview: '', stillPath: null }), ep(2, { overview: '' }), ep(3, { stillPath: null })],
      1,
      { attivo: true, visti: nessuno, rivelati: nessuno },
    )
    expect([...nascosti]).toEqual([2, 3])
  })
})
