import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { chiaveVideoteca, chiaveVideotecaArchivio } from './offlineCache'
import {
  caricaCopie,
  copiaArchivio,
  copiaVideoteca,
  copieCaricate,
  dimenticaCopieInMemoria,
  salvaCopiaArchivio,
  salvaCopiaVideoteca,
} from './copieVideoteca'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'

vi.mock('./logFailure', () => ({ logFailure: () => vi.fn() }))

const dati = new Map<string, string>()
beforeEach(() => {
  dati.clear()
  // Un disco nuovo per ogni prova.
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => void dati.set(k, v),
    removeItem: (k: string) => void dati.delete(k),
  })
  dimenticaCopieInMemoria()
})

const video = (id: string): VideoFile => ({ id, name: `${id}.mkv`, size: null, mimeType: 'video/mkv', cartella: null })
const voce = (id: string): VoceStreaming => ({
  drive_file_id: id, nome_file: null, tmdb_id: 1, media_type: 'movie', titolo: 'Alien', poster_path: null,
  stagione: null, episodio: null, abbinato_a_mano: false, posizione: 0, durata: null, secondi_visti: 0, visto_il: null,
})

describe('copie della videoteca in IndexedDB', () => {
  it('reggono una videoteca di seimila file, che in localStorage non ci stava', async () => {
    const tanti = Array.from({ length: 6000 }, (_, i) => voce(`jf-${i}`))
    await salvaCopiaArchivio('u1', tanti)
    await salvaCopiaVideoteca('u1', tanti.map((v) => video(v.drive_file_id)))
    dimenticaCopieInMemoria()
    await caricaCopie('u1')
    expect(copieCaricate('u1')).toBe(true)
    expect(copiaArchivio('u1')?.dati).toHaveLength(6000)
    expect(copiaVideoteca('u1')?.dati[5999].id).toBe('jf-5999')
  })

  it('la copia di prima, in localStorage, si porta in IndexedDB e si toglie da lì', async () => {
    dati.set(chiaveVideotecaArchivio('u1'), JSON.stringify({ salvatoIl: '2026-12-01T10:00:00Z', dati: [voce('jf-1')] }))
    await caricaCopie('u1')
    expect(copiaArchivio('u1')?.dati.map((v) => v.drive_file_id)).toEqual(['jf-1'])
    expect(dati.has(chiaveVideotecaArchivio('u1'))).toBe(false)
    dimenticaCopieInMemoria()
    await caricaCopie('u1')
    expect(copiaArchivio('u1')?.dati).toHaveLength(1)
  })

  it('le copie sono di un utente: un altro account non vede quelle del primo', async () => {
    await salvaCopiaVideoteca('u1', [video('jf-1')])
    dimenticaCopieInMemoria()
    await caricaCopie('u2')
    expect(copiaVideoteca('u2')).toBeNull()
    expect(dati.has(chiaveVideoteca('u1'))).toBe(false)
  })

  it('salvando, la copia nuova si legge subito, senza aspettare il disco', () => {
    void salvaCopiaArchivio('u1', [voce('jf-9')])
    expect(copiaArchivio('u1')?.dati[0].drive_file_id).toBe('jf-9')
  })
})
