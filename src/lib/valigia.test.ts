import { describe, it, expect } from 'vitest'
import { BYTE_PER_ORA, candidatiValigia, MARGINE_SPAZIO, riempiValigia, type VideoValigia } from './valigia'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'

const GB = 1024 ** 3
const file = (id: string, size: number | null = GB): VideoFile => ({ id, name: `${id}.mp4`, size, mimeType: 'video/mp4', cartella: null })
const voce = (id: string, o: Partial<VoceStreaming>): VoceStreaming => ({
  drive_file_id: id,
  nome_file: null,
  tmdb_id: null,
  media_type: 'movie',
  titolo: id,
  poster_path: null,
  stagione: null,
  episodio: null,
  abbinato_a_mano: false,
  posizione: 0,
  durata: 3600,
  secondi_visti: 0,
  visto_il: null,
  ...o,
})
const ep = (id: string, tmdb: number, titolo: string, e: number, o: Partial<VoceStreaming> = {}) =>
  voce(id, { media_type: 'tv', tmdb_id: tmdb, titolo, stagione: 1, episodio: e, durata: 2700, ...o })

describe('candidatiValigia', () => {
  const righe = [
    ep('sh1', 1, 'Shōgun', 1, { visto_il: '2026-11-20T21:00:00Z' }),
    ep('sh2', 1, 'Shōgun', 2),
    ep('sh3', 1, 'Shōgun', 3),
    // Spuntato nel diario, non nella videoteca: è visto lo stesso.
    ep('bb1', 2, 'Bluey', 1),
    ep('bb2', 2, 'Bluey', 2),
    // Mai cominciata: non è «in corso».
    ep('nn1', 3, 'Mai vista', 1),
    voce('alien', { tmdb_id: 348, titolo: 'Alien', posizione: 1800 }),
    voce('aliens', { tmdb_id: 679, titolo: 'Aliens' }),
    voce('kells', { tmdb_id: 26963, titolo: 'Kells' }),
    voce('visto', { tmdb_id: 78, titolo: 'Blade Runner', visto_il: '2026-01-01' }),
  ]
  const video = righe.map((r) => file(r.drive_file_id, r.drive_file_id === 'kells' ? null : GB))
  const ingressi = {
    video,
    archivio: new Map(righe.map((r) => [r.drive_file_id, r])),
    vistiNelDiario: new Map([['2-1-1', '2026-10-01']]),
    daVedere: new Set(['movie-679', 'movie-26963', 'movie-78']),
    salvati: new Set<string>(),
  }

  it('prima il film a metà, poi gli episodi dopo l’ultimo visto delle serie cominciate, poi i «da vedere»', () => {
    expect(candidatiValigia(ingressi).map((c) => c.id)).toEqual(['alien', 'sh2', 'sh3', 'bb2', 'aliens', 'kells'])
  })

  it('durata e peso dal file e dall’archivio; senza peso lo si stima dalla durata', () => {
    const c = candidatiValigia(ingressi)
    expect(c.find((x) => x.id === 'sh2')).toMatchObject({ titolo: 'Shōgun · S1E2', minuti: 45, byte: GB, stimato: false, serie: 'tv-1' })
    expect(c.find((x) => x.id === 'kells')).toMatchObject({ byte: Math.round(BYTE_PER_ORA), stimato: true })
  })

  it('mai ciò che è già salvato in Ciak', () => {
    expect(candidatiValigia({ ...ingressi, salvati: new Set(['sh2', 'alien']) }).map((c) => c.id)).toEqual(['sh3', 'bb2', 'aliens', 'kells'])
  })
})

describe('riempiValigia', () => {
  const v = (id: string, gb: number, minuti: number, serie: string | null = null): VideoValigia => ({ id, titolo: id, motivo: '', byte: gb * GB, stimato: false, minuti, serie })

  it('si ferma allo spazio (con un margine) e al tempo, saltando ciò che non ci sta', () => {
    const r = riempiValigia([v('a', 2, 100), v('grande', 10, 100), v('b', 1, 100)], { byteLiberi: 4 / MARGINE_SPAZIO * GB, minuti: 1000 })
    expect(r.scelti.map((x) => x.id)).toEqual(['a', 'b'])
    expect(r).toMatchObject({ byte: 3 * GB, minuti: 200, fuori: 1 })
    expect(riempiValigia([v('a', 1, 100), v('b', 1, 100)], { byteLiberi: 100 * GB, minuti: 150 }).scelti.map((x) => x.id)).toEqual(['a'])
  })

  it('un episodio che non ci sta lascia fuori anche quelli dopo della stessa serie', () => {
    const r = riempiValigia([v('e1', 1, 45, 's'), v('e2', 9, 45, 's'), v('e3', 1, 45, 's'), v('film', 1, 100)], { byteLiberi: 5 / MARGINE_SPAZIO * GB, minuti: 1000 })
    expect(r.scelti.map((x) => x.id)).toEqual(['e1', 'film'])
  })
})
