import { describe, it, expect } from 'vitest'
import { daLiberare, mesiFa } from './fareSpazio'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'
import type { EpisodioVideoteca } from './videoteca'

// Cosa si può togliere dal disco: il finito da tempo che non ti è rimasto nel
// cuore, dal più pesante. Mai i preferiti, i voti alti, i «da rivedere», ciò
// che è a metà o visto di recente; una serie solo finita, e intera.

const GB = 1024 ** 3
const video = (id: string, name: string, size: number): VideoFile => ({ id, name, size, mimeType: 'video/mp4', cartella: null })
const voce = (id: string, campi: Partial<VoceStreaming>): VoceStreaming => ({
  drive_file_id: id,
  nome_file: null,
  tmdb_id: null,
  media_type: 'movie',
  titolo: null,
  poster_path: null,
  stagione: null,
  episodio: null,
  abbinato_a_mano: false,
  posizione: 0,
  durata: null,
  secondi_visti: 0,
  visto_il: null,
  ...campi,
})
const titolo = (tmdb_id: number, campi: Record<string, unknown> = {}) => ({ tmdb_id, media_type: 'movie' as const, status: 'watched' as const, is_favorite: false, personal_rating: null, rewatch: false, watched_at: null, ...campi })
const episodio = (id: string, visto: boolean, guardato: string | null): EpisodioVideoteca => ({ id, nome: id, file: id, stagione: 1, episodio: 1, visto, posizione: 0, secondiVisti: 0, durata: null, guardato })

const VECCHIO = '2025-01-10T20:00:00Z'
const RECENTE = '2026-11-20T20:00:00Z'
const prima = '2026-05-30T00:00:00Z'

describe('daLiberare', () => {
  const tutti = [
    video('a', 'Alien.mp4', 4 * GB),
    video('b', 'Blade.Runner.mp4', 9 * GB),
    video('c', 'Casablanca.mp4', 2 * GB),
    video('d', 'Dune.mp4', 8 * GB),
    video('e', 'Ex.Machina.mp4', 3 * GB),
    video('f', 'Fargo.mp4', 5 * GB),
    video('g', 'Gravity.mp4', 6 * GB),
    video('s1', 'Chernobyl.S01E01.mp4', 2 * GB),
    video('s2', 'Chernobyl.S01E02.mp4', 2 * GB),
    video('t1', 'Dark.S01E01.mp4', 2 * GB),
    video('t2', 'Dark.S01E02.mp4', 2 * GB),
  ]
  const archivio = new Map([
    ['a', voce('a', { tmdb_id: 1, titolo: 'Alien', visto_il: VECCHIO })],
    ['b', voce('b', { tmdb_id: 2, titolo: 'Blade Runner', visto_il: VECCHIO })],
    ['c', voce('c', { tmdb_id: 3, titolo: 'Casablanca', visto_il: VECCHIO })],
    ['d', voce('d', { tmdb_id: 4, titolo: 'Dune', visto_il: RECENTE })],
    ['e', voce('e', { tmdb_id: 5, titolo: 'Ex Machina', posizione: 1200, durata: 6000 })],
    ['f', voce('f', { tmdb_id: 6, titolo: 'Fargo' })],
    ['g', voce('g', { tmdb_id: 7, titolo: 'Gravity', visto_il: VECCHIO })],
  ])
  const titoli = [titolo(2, { is_favorite: true }), titolo(3, { personal_rating: 4.5 }), titolo(6, { watched_at: '2024-03-01' }), titolo(7, { rewatch: true })]
  const serie = [
    { chiave: 'tv-87108', titolo: 'Chernobyl', tmdb: 'tv-87108', ids: ['s1', 's2'], episodi: [episodio('s1', true, VECCHIO), episodio('s2', true, VECCHIO)] },
    { chiave: 'tv-70523', titolo: 'Dark', tmdb: 'tv-70523', ids: ['t1', 't2'], episodi: [episodio('t1', true, VECCHIO), episodio('t2', false, null)] },
  ]

  it('il finito da tempo, dal più pesante; una serie solo se finita, col peso di tutti gli episodi', () => {
    const proposte = daLiberare({ video: tutti, archivio, serie, titoli, prima })
    expect(proposte.map((p) => [p.titolo, p.byte / GB])).toEqual([
      ['Fargo', 5],
      ['Alien', 4],
      ['Chernobyl', 4],
    ])
  })

  it('mai i preferiti, i voti da 4 in su, i «da rivedere», ciò che è a metà o visto da poco', () => {
    const titoliProposti = daLiberare({ video: tutti, archivio, serie, titoli, prima }).map((p) => p.titolo)
    for (const caro of ['Blade Runner', 'Casablanca', 'Gravity', 'Ex Machina', 'Dune', 'Dark']) expect(titoliProposti).not.toContain(caro)
  })

  it('visto nell’archivio conta anche senza il lettore, con la sua data', () => {
    expect(daLiberare({ video: tutti, archivio, serie, titoli, prima }).find((p) => p.titolo === 'Fargo')?.vistoIl).toBe('2024-03-01')
  })

  it('due copie dello stesso film si liberano insieme', () => {
    const copie = [video('a', 'Alien.mp4', 4 * GB), video('a2', 'Alien.copia.mp4', 3 * GB)]
    const conCopia = new Map([...archivio, ['a2', voce('a2', { tmdb_id: 1, titolo: 'Alien' })]])
    const [alien] = daLiberare({ video: copie, archivio: conCopia, serie: [], titoli: [], prima })
    expect(alien.file.map((f) => f.id)).toEqual(['a', 'a2'])
    expect(alien.byte).toBe(7 * GB)
  })

  it('mesiFa: la data di sei mesi prima', () => {
    expect(mesiFa(6, new Date('2026-11-30T10:00:00Z')).slice(0, 10)).toBe('2026-05-30')
  })
})
