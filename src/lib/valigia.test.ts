import { describe, it, expect } from 'vitest'
import { BYTE_PER_ORA, candidatiValigia, MARGINE_SPAZIO, spazioUtile, totaleValigia, videoDellaValigia } from './valigia'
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

describe('la valigia scelta da chi parte', () => {
  const righe = [
    ep('sh2', 1, 'Shōgun', 2),
    ep('sh1', 1, 'Shōgun', 1),
    voce('alien', { tmdb_id: 348, titolo: 'Alien' }),
  ]
  const video = [...righe.map((r) => file(r.drive_file_id)), file('ignoto', null)]
  const archivio = new Map(righe.map((r) => [r.drive_file_id, r]))

  it('si sceglie da tutta la videoteca, riconosciuta o no, in ordine; il già salvato no', () => {
    // Prima Ciak la riempiva da solo, e la valigia era piena di cose non scelte.
    const tutti = videoDellaValigia({ video, archivio, salvati: new Set(['alien']) })
    expect(tutti.map((v) => v.titolo)).toEqual(['ignoto.mp4', 'Shōgun · S1E1', 'Shōgun · S1E2'])
    expect(tutti.find((v) => v.id === 'ignoto')).toMatchObject({ motivo: 'Nella videoteca', minuti: 110, stimato: true })
  })

  it('il totale dice tempo e spazio di ciò che si è scelto; lo spazio utile lascia un margine', () => {
    const tutti = videoDellaValigia({ video, archivio, salvati: new Set() })
    expect(totaleValigia(tutti.filter((v) => v.id.startsWith('sh')))).toEqual({ byte: 2 * GB, minuti: 90 })
    expect(totaleValigia([])).toEqual({ byte: 0, minuti: 0 })
    expect(spazioUtile(10 * GB)).toBe(10 * GB * MARGINE_SPAZIO)
  })
})
