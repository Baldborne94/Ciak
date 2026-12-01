import { describe, it, expect } from 'vitest'
import { arredoPer, MAX_CONSIGLIATI, MAX_IN_CORSO, MAX_NOVITA, MAX_QUADRI } from './negozioArredo'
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

  it('fra titoli amati allo stesso modo l’espositore cambia ogni giorno, ma non durante il giorno', () => {
    const tanti = Array.from({ length: 30 }, (_, i) => titolo(100 + i, { is_favorite: true }))
    const tutte = tanti.map((t) => custodia(t.title, { chiavi: [`movie-${t.tmdb_id}`] }))
    const di = (giorno: string) => arredoPer({ custodie: tutte, titoli: tanti, nickname: null, giorno }).consigliati.map((c) => c.titolo)
    expect(di('2026-11-29')).toEqual(di('2026-11-29'))
    expect(di('2026-11-30')).not.toEqual(di('2026-11-29'))
    // Un preferito vince sempre su un voto, qualunque giorno sia.
    const conVoto = [...tutte, custodia('Votato', { chiavi: ['movie-999'] })]
    const voti = [...tanti, titolo(999, { personal_rating: 5 })]
    for (const giorno of ['2026-11-29', '2026-11-30', '2026-12-01']) {
      expect(arredoPer({ custodie: conVoto, titoli: voti.slice(0, 3).concat(voti.slice(-1)), nickname: null, giorno }).consigliati.at(-1)?.titolo).toBe('Votato')
    }
  })

  it('il tappeto all’ingresso viene dal profilo: a chi vive di brividi il sigillo', () => {
    expect(arredo.tema).toEqual({ tappeto: 'sigillo' })
    // Senza profilo, il tappeto rosso.
    expect(arredoPer({ custodie, titoli: [titolo(1)], nickname: null }).tema).toEqual({ tappeto: 'rosso' })
  })

  it('gli ultimi arrivi: dal più recente, dopo il primo giorno della videoteca', () => {
    const arrivi = [
      custodia('Vecchio', { aggiunto: '2025-01-01T10:00:00Z' }),
      custodia('Nuovissimo', { aggiunto: '2026-11-28T10:00:00Z' }),
      custodia('Senza data'),
      custodia('Serie con un episodio nuovo', { tipo: 'serie', aggiunto: '2026-11-27T10:00:00Z' }),
    ]
    // «Vecchio» è del primo giorno: c'era già. Chi non ha una data non si sa.
    expect(arredoPer({ custodie: arrivi, titoli: [], nickname: null }).novita.map((c) => c.titolo)).toEqual(['Nuovissimo', 'Serie con un episodio nuovo'])
    const tante = Array.from({ length: 20 }, (_, i) => custodia(`T${i}`, { aggiunto: `2026-01-${String(i + 1).padStart(2, '0')}` }))
    expect(arredoPer({ custodie: tante, titoli: [], nickname: null }).novita).toHaveLength(MAX_NOVITA)
    // Tutto arrivato lo stesso giorno, a ore diverse: niente di nuovo.
    const inBlocco = Array.from({ length: 5 }, (_, i) => custodia(`B${i}`, { aggiunto: `2026-03-01T1${i}:00:00Z` }))
    expect(arredoPer({ custodie: inBlocco, titoli: [], nickname: null }).novita).toEqual([])
  })

  it('«Continua a guardare»: ciò che è in corso, dall’ultimo guardato', () => {
    const tutte = [
      custodia('Mai cominciato'),
      custodia('Ieri', { inCorso: '2026-11-29T21:00:00Z' }),
      custodia('Il mese scorso', { tipo: 'serie', inCorso: '2026-10-10T21:00:00Z' }),
      custodia('Non si sa quando', { inCorso: '' }),
      custodia('Stasera', { tipo: 'cofanetto', inCorso: '2026-11-30T20:00:00Z' }),
    ]
    expect(arredoPer({ custodie: tutte, titoli: [], nickname: null }).inCorso.map((c) => c.titolo)).toEqual(['Stasera', 'Ieri', 'Il mese scorso', 'Non si sa quando'])
    const tante = Array.from({ length: 20 }, (_, i) => custodia(`T${i}`, { inCorso: `2026-01-${String(i + 1).padStart(2, '0')}` }))
    expect(arredoPer({ custodie: tante, titoli: [], nickname: null }).inCorso).toHaveLength(MAX_IN_CORSO)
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

  it('in stagione l’espositore ha i titoli della festa, prima quelli che ami; con meno di due, niente addobbi', () => {
    const festa = [
      custodia('Shining', { chiavi: ['movie-3'], generi: [27] }),
      custodia('Zombi', { chiavi: ['movie-2'], generi: [27] }),
      custodia('Mamma ho perso l’aereo', { chiavi: ['movie-20'], generi: [35], parole: ['christmas'] }),
      custodia('Commedia', { chiavi: ['movie-21'], generi: [35] }),
    ]
    const halloween = arredoPer({ custodie: festa, titoli, nickname: null, giorno: '2026-10-31' })
    expect(halloween.stagione?.id).toBe('halloween')
    // Zombi è un preferito, Shining un voto: prima Zombi.
    expect(halloween.consigliati.map((c) => c.titolo)).toEqual(['Zombi', 'Shining'])
    // A Natale un film solo: l'espositore resta quello dei consigliati.
    const natale = arredoPer({ custodie: festa, titoli, nickname: null, giorno: '2026-12-20' })
    expect(natale.stagione).toBeNull()
    expect(natale.consigliati.map((c) => c.titolo)).toEqual(['Zombi', 'Shining'])
    // Fuori stagione, niente.
    expect(arredoPer({ custodie: festa, titoli, nickname: null, giorno: '2026-06-01' }).stagione).toBeNull()
  })

  it('con gli addobbi spenti nelle Impostazioni, anche in stagione resta l’espositore dei consigliati', () => {
    const festa = [
      custodia('Klaus', { chiavi: ['movie-30'], generi: [16], parole: ['christmas'] }),
      custodia('Mamma ho perso l’aereo', { chiavi: ['movie-20'], generi: [35], parole: ['christmas'] }),
      custodia('Zombi', { chiavi: ['movie-2'], generi: [27] }),
    ]
    const acceso = arredoPer({ custodie: festa, titoli, nickname: null, giorno: '2026-12-01' })
    expect(acceso.stagione?.id).toBe('natale')
    const spento = arredoPer({ custodie: festa, titoli, nickname: null, giorno: '2026-12-01', addobbi: false })
    expect(spento.stagione).toBeNull()
    expect(spento.consigliati.map((c) => c.titolo)).toEqual(['Zombi'])
  })

  it('il nome e il profilo cinefilo, come nel Profilo', () => {
    expect(arredo.proprietario).toBe('Baldborne')
    expect(arredo.persona?.label).toBe('Anima del Brivido')
    // Con pochi titoli il profilo è ancora «in calibrazione»: non dice niente di te.
    expect(arredoPer({ custodie, titoli: [titolo(1)], nickname: '' })).toMatchObject({ proprietario: null, persona: null })
  })
})
