import { describe, expect, it } from 'vitest'
import { filmAMeta } from './filmAMeta'
import type { VoceStreaming } from './streaming'

function voce(over: Partial<VoceStreaming>): VoceStreaming {
  return {
    drive_file_id: 'loc-a',
    nome_file: null,
    tmdb_id: 348,
    media_type: 'movie',
    titolo: 'Alien',
    poster_path: null,
    stagione: null,
    episodio: null,
    abbinato_a_mano: false,
    posizione: 2000,
    durata: 7000,
    secondi_visti: 2000,
    visto_il: null,
    updated_at: '2026-12-01T20:00:00Z',
    ...over,
  }
}

const ids = (v: VoceStreaming[], tolti = {}) => filmAMeta(v, tolti).map((f) => f.voce.drive_file_id)

describe('filmAMeta', () => {
  it('un film cominciato e non finito è da riprendere, col suo progresso', () => {
    const [f] = filmAMeta([voce({})], {})
    expect(f.voce.titolo).toBe('Alien')
    expect(f.progresso).toBeCloseTo(2000 / 7000)
  })

  it('non contano: appena aperto, finito, segnato visto, gli episodi, i file non riconosciuti', () => {
    expect(ids([
      voce({ drive_file_id: 'aperto', posizione: 60 }),
      voce({ drive_file_id: 'finito', posizione: 6900, secondi_visti: 6000 }),
      voce({ drive_file_id: 'visto', visto_il: '2026-12-01' }),
      voce({ drive_file_id: 'episodio', media_type: 'tv', stagione: 1, episodio: 2 }),
      voce({ drive_file_id: 'ignoto', tmdb_id: null, media_type: null }),
      voce({ drive_file_id: 'senza-durata', durata: null }),
    ])).toEqual([])
  })

  it('saltare alla fine senza guardarlo non lo dà per finito', () => {
    expect(ids([voce({ posizione: 6900, secondi_visti: 300 })])).toEqual(['loc-a'])
  })

  it('l’ultimo guardato va davanti, e due copie dello stesso film sono una', () => {
    expect(ids([
      voce({ drive_file_id: 'alien-720', updated_at: '2026-11-01T00:00:00Z' }),
      voce({ drive_file_id: 'kells', tmdb_id: 26963, updated_at: '2026-11-20T00:00:00Z' }),
      voce({ drive_file_id: 'alien-1080', updated_at: '2026-12-01T00:00:00Z' }),
    ])).toEqual(['alien-1080', 'kells'])
  })

  it('il ✕ della Cineteca vale anche qui, finché non lo si riprende', () => {
    const tolti = { 'loc-a': '2026-12-01T20:00:00Z' }
    expect(ids([voce({})], tolti)).toEqual([])
    expect(ids([voce({ updated_at: '2026-12-02T21:00:00Z' })], tolti)).toEqual(['loc-a'])
  })

  it('un video di YouTube lasciato a metà c’è anche se TMDB non lo conosce; gli altri file sconosciuti no', () => {
    const tubo = voce({ drive_file_id: 'jf-tubo', tmdb_id: null, media_type: null, titolo: null, nome_file: 'Outlast 2 [pnvFiYTsaYk].mkv' })
    const ignoto = voce({ drive_file_id: 'loc-ignoto', tmdb_id: null, media_type: null })
    const [f, ...altri] = filmAMeta([tubo, ignoto], {}, new Set(['jf-tubo']))
    expect(altri).toEqual([])
    expect(f).toMatchObject({ youtube: true, voce: { drive_file_id: 'jf-tubo' } })
    // Due video di YouTube diversi restano due (niente titolo di TMDB per unirli).
    expect(filmAMeta([tubo, { ...tubo, drive_file_id: 'jf-altro' }], {}, new Set(['jf-tubo', 'jf-altro']))).toHaveLength(2)
  })
})
