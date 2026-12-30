import { describe, expect, it } from 'vitest'
import { righeOrfane, type LetturaVideoteca } from './righeOrfane'
import type { VoceStreaming } from './streaming'

function voce(id: string, extra: Partial<VoceStreaming> = {}): VoceStreaming {
  return {
    drive_file_id: id,
    nome_file: `${id}.mkv`,
    tmdb_id: 603,
    media_type: 'movie',
    titolo: 'Matrix',
    poster_path: null,
    stagione: null,
    episodio: null,
    abbinato_a_mano: false,
    posizione: 0,
    durata: null,
    secondi_visti: 0,
    visto_il: null,
    ...extra,
  }
}

const tutta: LetturaVideoteca = { presenti: new Set(['jf-1', 'loc-1']), casaIntera: true, cartellaIntera: true }
const ids = (v: VoceStreaming[]) => v.map((x) => x.drive_file_id).sort()

describe('righeOrfane', () => {
  it('dimentica le righe dei file che la lettura non ha trovato', () => {
    const voci = [voce('jf-1'), voce('jf-2'), voce('loc-1'), voce('loc-2'), voce('1AbCdriveVecchio')]
    expect(ids(righeOrfane(voci, tutta))).toEqual(['1AbCdriveVecchio', 'jf-2', 'loc-2'])
  })

  it('tiene i visti, i punti di ripresa, i minuti guardati e i titoli scelti a mano', () => {
    const voci = [
      voce('jf-visto', { visto_il: '2026-11-02T20:00:00Z' }),
      voce('jf-meta', { posizione: 1800, durata: 6000 }),
      voce('jf-guardato', { secondi_visti: 120 }),
      voce('jf-mano', { abbinato_a_mano: true }),
      voce('jf-niente'),
    ]
    expect(ids(righeOrfane(voci, tutta))).toEqual(['jf-niente'])
  })

  it('non giudica una fonte che non ha risposto o letta a metà', () => {
    const voci = [voce('jf-2'), voce('loc-2'), voce('driveVecchio')]
    // Il server di casa spento: dei suoi file non si sa niente.
    expect(ids(righeOrfane(voci, { ...tutta, casaIntera: false }))).toEqual(['driveVecchio', 'loc-2'])
    // La cartella con le categorie del server saltate: i suoi file di quelle
    // categorie non sono stati letti, non sono spariti.
    expect(ids(righeOrfane(voci, { ...tutta, cartellaIntera: false }))).toEqual(['driveVecchio', 'jf-2'])
  })

  it('tiene i video salvati in Ciak, che si guardano anche senza originale', () => {
    expect(ids(righeOrfane([voce('jf-2'), voce('jf-3')], tutta, new Set(['jf-3'])))).toEqual(['jf-2'])
  })
})
