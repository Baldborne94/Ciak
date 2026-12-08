import { beforeEach, describe, expect, it, vi } from 'vitest'
import { leggiRiprendi, salvaRiprendi, vociDaRicordare } from './copiaRiprendi'
import type { ContinueItem } from './episodes'
import type { VoceStreaming } from './streaming'

const dati = new Map<string, string>()
beforeEach(() => {
  dati.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => void dati.set(k, v),
    removeItem: (k: string) => void dati.delete(k),
  })
})

const voce = (id: string, campi: Partial<VoceStreaming> = {}): VoceStreaming => ({
  drive_file_id: id, nome_file: null, tmdb_id: 1, media_type: 'movie', titolo: null, poster_path: null,
  stagione: null, episodio: null, abbinato_a_mano: false, posizione: 0, durata: null, secondi_visti: 0, visto_il: null, ...campi,
})
const southPark: ContinueItem = { tvId: 2190, title: 'South Park', posterPath: null, genreIds: [], season: 29, episode: 5, watchedCount: 326, totalEpisodes: 337 }

describe('copia di «Riprendi a guardare»', () => {
  it('ricorda i film a metà e, delle serie, solo il file dell’episodio da riprendere', () => {
    const kells = voce('jf-kells', { tmdb_id: 12, posizione: 460, durata: 4500 })
    const videoteca = [
      kells,
      voce('jf-sp-29-4', { media_type: 'tv', tmdb_id: 2190, stagione: 29, episodio: 4 }),
      voce('jf-sp-29-5', { media_type: 'tv', tmdb_id: 2190, stagione: 29, episodio: 5 }),
      // Un film con lo stesso numero della serie non è l'episodio.
      voce('jf-film-2190', { media_type: 'movie', tmdb_id: 2190 }),
    ]
    const ricordate = vociDaRicordare([{ voce: kells, progresso: 0.1 }], [southPark], videoteca)
    expect(ricordate.map((v) => v.drive_file_id)).toEqual(['jf-kells', 'jf-sp-29-5'])
  })

  it('si rilegge com’era, ed è di un utente solo', () => {
    salvaRiprendi('u1', { serie: [southPark], voci: [voce('jf-1')] })
    expect(leggiRiprendi('u1')).toEqual({ serie: [southPark], voci: [voce('jf-1')] })
    expect(leggiRiprendi('u2')).toBeNull()
  })

  it('una copia rovinata non si usa', () => {
    salvaRiprendi('u1', { serie: [southPark], voci: [] })
    dati.set([...dati.keys()][0], '{"serie":3}')
    expect(leggiRiprendi('u1')).toBeNull()
  })
})
