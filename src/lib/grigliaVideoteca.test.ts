import { describe, it, expect } from 'vitest'
import { schedaDellaSerie, vocePerGriglia } from './grigliaVideoteca'
import { custodia } from './negozioProva'
import type { VoceStreaming } from './streaming'

// Cosa dice una locandina: la barra, la nota sotto il titolo, la qualità.

const voce = (posizione: number, durata: number) => ({ posizione, durata }) as VoceStreaming

describe('vocePerGriglia', () => {
  it('un film a metà ha la barra e «Riprendi»; la qualità dal nome del file', () => {
    const c = custodia('Aliens', {}, { stato: 'riprendi', file: 'Aliens.1986.1080p.mp4' })
    expect(vocePerGriglia(c, { voce: voce(3000, 8000) })).toMatchObject({ progresso: 0.375, nota: 'Riprendi', qualita: 'HD' })
    expect(vocePerGriglia(custodia('Alien'))).toMatchObject({ progresso: null, nota: null, qualita: null })
  })

  it('una serie: la barra dice gli episodi visti, la nota da dove si continua', () => {
    const c = custodia('Shōgun', { tipo: 'serie' }, { episodio: 'S1E3', file: 'Shogun.S01E03.2160p.HDR.mp4' })
    const episodi = [{ visto: true }, { visto: true }, { visto: false }, { visto: false }]
    expect(vocePerGriglia(c, { episodi })).toEqual({ custodia: c, progresso: 0.5, nota: 'Continua S1E3', qualita: '4K HDR' })
    expect(vocePerGriglia(c, { episodi: [{ visto: false }, { visto: false }] }).nota).toBe('2 episodi')
    expect(vocePerGriglia(custodia('Finita', { tipo: 'serie' }, { stato: 'visto' }), { episodi: [{ visto: true }] })).toMatchObject({ progresso: null, nota: '✓ Vista' })
  })

  it('un cofanetto: la barra dice i film visti; niente qualità, i film possono essere diversi', () => {
    const visto = custodia('Alien', {}, { stato: 'visto' }).disco
    const aMeta = custodia('Aliens', {}, { stato: 'riprendi' }).disco
    const c = custodia('Saga di Alien', { tipo: 'cofanetto', dischi: [visto, aMeta, custodia('Alien³').disco], disco: aMeta })
    expect(vocePerGriglia(c)).toMatchObject({ progresso: 1 / 3, nota: 'Riprendi «Aliens»', qualita: null })
  })
})

describe('schedaDellaSerie', () => {
  it('una serie riconosciuta si apre nella sua scheda, all’episodio da cui continuare', () => {
    expect(schedaDellaSerie(custodia('South Park', { tipo: 'serie', chiavi: ['tv-2190'] }, { episodio: 'S21E2' }))).toBe('/title/tv/2190?season=21&episode=2')
    expect(schedaDellaSerie(custodia('Senza sigla', { tipo: 'serie', chiavi: ['tv-5'] }))).toBe('/title/tv/5')
  })

  it('una serie non riconosciuta, un film o un cofanetto no', () => {
    expect(schedaDellaSerie(custodia('Cartella', { tipo: 'serie', chiavi: [] }, { episodio: 'S1E1' }))).toBeNull()
    expect(schedaDellaSerie(custodia('Alien', { chiavi: ['movie-348'] }))).toBeNull()
  })
})
