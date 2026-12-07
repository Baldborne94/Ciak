import { describe, expect, it } from 'vitest'
import { episodioDaRiprendere, prossimoEpisodio } from './prossimoEpisodio'

// L'episodio che «Riprendi a guardare» propone: quello dopo l'ultimo visto,
// come la videoteca (prossimoDaGuardare), non il primo buco dall'inizio. Chi
// sta guardando la nona stagione non va rimandato alla sesta per un episodio
// saltato.

const STAGIONI = [
  { seasonNumber: 1, episodeCount: 3 },
  { seasonNumber: 2, episodeCount: 2 },
]

describe('prossimoEpisodio', () => {
  it('riparte dopo l’ultimo visto, anche se prima c’è un buco', () => {
    const visti = new Set(['1-1', '1-3', '2-1'])
    expect(prossimoEpisodio(STAGIONI, visti, '2-1')).toEqual({ season: 2, episode: 2 })
  })

  it('l’ultimo visto è in fondo: torna al primo buco', () => {
    const visti = new Set(['1-1', '1-3', '2-1', '2-2'])
    expect(prossimoEpisodio(STAGIONI, visti, '2-2')).toEqual({ season: 1, episode: 2 })
  })

  it('senza episodi visti si parte dal primo', () => {
    expect(prossimoEpisodio(STAGIONI, new Set(), null)).toEqual({ season: 1, episode: 1 })
  })

  it('tutto visto: niente da riprendere', () => {
    expect(prossimoEpisodio(STAGIONI, new Set(['1-1', '1-2', '1-3', '2-1', '2-2']), '1-2')).toBeNull()
  })

  it('gli speciali (stagione 0) non contano', () => {
    expect(prossimoEpisodio([{ seasonNumber: 0, episodeCount: 4 }, ...STAGIONI], new Set(), null)).toEqual({ season: 1, episode: 1 })
  })
})

// L'etichetta «Prossimo» nell'elenco degli episodi della scheda.
describe('episodioDaRiprendere', () => {
  it('una serie mai cominciata non ha un «Prossimo»', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set())).toBeNull()
  })

  it('è il primo non visto dopo l’ultimo visto', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set(['1-1']))).toEqual({ season: 1, episode: 2 })
  })

  it('finita una stagione, è il primo della stagione dopo', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set(['1-1', '1-2', '1-3']))).toEqual({ season: 2, episode: 1 })
  })

  it('un episodio saltato più indietro non lo riporta indietro', () => {
    // Visto l'1 e il 3: si continua dalla seconda stagione, non dal buco.
    expect(episodioDaRiprendere(STAGIONI, new Set(['1-1', '1-3']))).toEqual({ season: 2, episode: 1 })
  })

  it('«l’ultimo visto» è il più avanti nella serie, in qualunque ordine arrivino le spunte', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set(['2-1', '1-1']))).toEqual({ season: 2, episode: 2 })
  })

  it('visto l’ultimo episodio con un buco prima: il buco', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set(['1-1', '1-3', '2-1', '2-2']))).toEqual({ season: 1, episode: 2 })
  })

  it('tutto visto: nessun «Prossimo»', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set(['1-1', '1-2', '1-3', '2-1', '2-2']))).toBeNull()
  })

  it('gli speciali non cominciano la serie, e non sono mai il prossimo', () => {
    const conSpeciali = [{ seasonNumber: 0, episodeCount: 4 }, ...STAGIONI]
    expect(episodioDaRiprendere(conSpeciali, new Set(['0-1']))).toBeNull()
    expect(episodioDaRiprendere(conSpeciali, new Set(['0-1', '1-3']))).toEqual({ season: 2, episode: 1 })
  })

  it('una spunta su un episodio che TMDB non elenca più non conta', () => {
    expect(episodioDaRiprendere(STAGIONI, new Set(['1-9']))).toBeNull()
  })
})
