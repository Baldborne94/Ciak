import { describe, it, expect } from 'vitest'
import { stagioniUscite } from './stagioni'

// Solo gli episodi già andati in onda: quelli annunciati non «mancano».

const stagione = (season_number: number, episode_count: number) => ({ id: season_number, season_number, episode_count, name: '', air_date: null, poster_path: null, overview: '' })

describe('stagioniUscite', () => {
  it('la stagione in corso conta fino all’ultimo episodio trasmesso; quella annunciata non c’è', () => {
    const raw = { seasons: [stagione(0, 4), stagione(1, 8), stagione(2, 10), stagione(3, 8)], last_episode_to_air: { season_number: 2, episode_number: 3 } }
    expect(stagioniUscite(raw)).toEqual([
      { stagione: 1, episodi: 8 },
      { stagione: 2, episodi: 3 },
    ])
  })

  it('una serie finita conta tutto; una mai andata in onda niente', () => {
    expect(stagioniUscite({ seasons: [stagione(1, 5), stagione(2, 5)], last_episode_to_air: { season_number: 2, episode_number: 5 } })).toEqual([
      { stagione: 1, episodi: 5 },
      { stagione: 2, episodi: 5 },
    ])
    expect(stagioniUscite({ seasons: [stagione(1, 6)], last_episode_to_air: null })).toEqual([])
  })
})
