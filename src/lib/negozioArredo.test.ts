import { describe, it, expect } from 'vitest'
import { arredoPer, MAX_CONSIGLIATI, MAX_QUADRI } from './negozioArredo'
import { custodia } from './negozioProva'
import type { UserTitle } from './types'

// L'arredamento viene dai tuoi gusti: preferiti e voti dell'archivio, il
// profilo cinefilo, il nickname. Qui cosa finisce sull'espositore e alle pareti.

function titolo(id: number, campi: Partial<UserTitle> = {}): UserTitle {
  return {
    id: `t${id}`,
    user_id: 'u',
    tmdb_id: id,
    media_type: 'movie',
    title: `Titolo ${id}`,
    poster_path: `/p${id}.jpg`,
    status: 'watched',
    is_favorite: false,
    personal_rating: null,
    notes: null,
    watched_at: null,
    genre_ids: [27],
    rewatch: false,
    created_at: '',
    updated_at: '',
    ...campi,
  }
}

describe('arredoPer', () => {
  const custodie = [
    custodia('Alien', { chiavi: ['movie-1'] }),
    custodia('Zombi', { chiavi: ['movie-2'] }),
    custodia('Shining', { chiavi: ['movie-3'] }),
    custodia('Akira', { chiavi: ['movie-4', 'tv-4'] }),
    custodia('Mai votato', { chiavi: ['movie-5'] }),
  ]
  const titoli = [
    titolo(1, { personal_rating: 4 }),
    titolo(2, { is_favorite: true }),
    titolo(3, { personal_rating: 5 }),
    titolo(4, { media_type: 'anime', personal_rating: 3 }),
    titolo(9, { is_favorite: true, personal_rating: 5, title: 'Fuori dalla videoteca' }),
  ]
  const arredo = arredoPer({ custodie, titoli, nickname: '  Baldborne ' })

  it('sull’espositore le custodie dei titoli che ami di più: i preferiti, poi i voti', () => {
    expect(arredo.consigliati.map((c) => c.titolo)).toEqual(['Zombi', 'Shining', 'Alien', 'Akira'])
  })

  it('un anime o un cartone dell’archivio si ritrova nella videoteca come film o come serie', () => {
    expect(arredo.consigliati.map((c) => c.titolo)).toContain('Akira')
  })

  it('alle pareti i preferiti e i voti alti di tutto l’archivio, anche fuori dalla videoteca, uno per titolo', () => {
    const doppio = [...titoli, titolo(2, { id: 'altra-riga', is_favorite: true })]
    expect(arredoPer({ custodie, titoli: doppio, nickname: null }).quadri.map((q) => q.titolo)).toEqual(['Fuori dalla videoteca', 'Titolo 2', 'Titolo 3', 'Titolo 1'])
    // Senza locandina non c'è niente da appendere; con un voto basso non dice chi sei.
    expect(arredo.quadri.map((q) => q.titolo)).not.toContain('Titolo 4')
    expect(arredoPer({ custodie, titoli: [titolo(1, { is_favorite: true, poster_path: null })], nickname: null }).quadri).toEqual([])
  })

  it('mai più dei posti che ci sono', () => {
    const tanti = Array.from({ length: 30 }, (_, i) => titolo(100 + i, { is_favorite: true }))
    const tutte = tanti.map((t) => custodia(t.title, { chiavi: [`movie-${t.tmdb_id}`] }))
    const pieno = arredoPer({ custodie: tutte, titoli: tanti, nickname: null })
    expect(pieno.consigliati).toHaveLength(MAX_CONSIGLIATI)
    expect(pieno.quadri).toHaveLength(MAX_QUADRI)
  })

  it('senza voti né preferiti l’espositore mostra ciò che hai visto, non resta vuoto', () => {
    const vista = custodia('Già vista', {}, { stato: 'visto' })
    expect(arredoPer({ custodie: [custodia('Mai vista'), vista], titoli: [], nickname: null }).consigliati.map((c) => c.titolo)).toEqual(['Già vista'])
  })

  it('il nome e il profilo cinefilo, come nel Profilo', () => {
    expect(arredo.proprietario).toBe('Baldborne')
    expect(arredo.persona?.label).toBe('Anima del Brivido')
    // Con pochi titoli il profilo è ancora «in calibrazione»: non dice niente di te.
    expect(arredoPer({ custodie, titoli: [titolo(1)], nickname: '' })).toMatchObject({ proprietario: null, persona: null })
  })
})
