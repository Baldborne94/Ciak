import { describe, it, expect } from 'vitest'
import { daRiconoscere, doppioni, rotti, senzaItaliano } from './saluteVideoteca'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'
import type { EsameFile } from './esameFile'

// Le regole della «Salute della videoteca»: cosa è rotto, cosa è doppio, cosa
// non è riconosciuto, cosa non ha l'italiano.

const video = (id: string, name: string, size = 1): VideoFile => ({ id, name, size, mimeType: 'video/mp4', cartella: null })
const voce = (id: string, campi: Partial<VoceStreaming>): VoceStreaming => ({
  drive_file_id: id,
  nome_file: null,
  tmdb_id: null,
  media_type: null,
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
const esame = (id: string, campi: Partial<EsameFile> = {}): [string, EsameFile] => [id, { id, rotto: false, italiano: true, ...campi }]

const tutti = [
  video('a1', 'Aliens.1986.mp4', 3),
  video('a2', 'Aliens.1986.1080p.mp4', 9),
  video('b', 'Blade.Runner.mp4'),
  video('s1', 'Chernobyl.S01E01.mp4'),
  video('s1bis', 'Chernobyl.S01E01.copia.mp4'),
  video('s2', 'Chernobyl.S01E02.mp4'),
  video('x', 'Boh.2019.mp4'),
]
const archivio = new Map([
  ['a1', voce('a1', { tmdb_id: 679, media_type: 'movie', titolo: 'Aliens' })],
  ['a2', voce('a2', { tmdb_id: 679, media_type: 'movie', titolo: 'Aliens' })],
  // Lo stesso numero, ma una serie: non è un doppione di Aliens.
  ['b', voce('b', { tmdb_id: 679, media_type: 'tv', titolo: 'Blade Runner', stagione: null, episodio: null })],
  ['s1', voce('s1', { tmdb_id: 87108, media_type: 'tv', titolo: 'Chernobyl', stagione: 1, episodio: 1 })],
  ['s1bis', voce('s1bis', { tmdb_id: 87108, media_type: 'tv', titolo: 'Chernobyl', stagione: 1, episodio: 1 })],
  ['s2', voce('s2', { tmdb_id: 87108, media_type: 'tv', titolo: 'Chernobyl', stagione: 1, episodio: 2 })],
  ['x', voce('x', {})],
])

describe('saluteVideoteca', () => {
  it('doppioni: lo stesso film o lo stesso episodio, col file più grande prima; la chiave è composta', () => {
    const d = doppioni(tutti, archivio)
    expect(d.map((x) => [x.titolo, x.file.map((f) => f.id)])).toEqual([
      ['Aliens', ['a2', 'a1']],
      ['Chernobyl · S1E1', ['s1', 's1bis']],
    ])
  })

  it('da riconoscere: i file senza titolo di TMDB, anche quelli mai visti dal riconoscimento', () => {
    expect(daRiconoscere([...tutti, video('nuovo', 'Nuovo.mp4')], archivio).map((v) => v.id)).toEqual(['x', 'nuovo'])
  })

  it('rotti: quelli che l’esame dice rotti', () => {
    expect(rotti(tutti, new Map([esame('b', { rotto: true }), esame('a1')])).map((v) => v.id)).toEqual(['b'])
  })

  it('senza italiano: i film uno per uno, gli episodi insieme sotto la serie; «non si sa» non conta', () => {
    const esami = new Map([esame('a1', { italiano: false }), esame('a2', { italiano: null }), esame('s1', { italiano: false }), esame('s2', { italiano: false }), esame('s1bis')])
    expect(senzaItaliano(tutti, esami, archivio).map((g) => [g.titolo, g.file.map((f) => f.id), g.totale])).toEqual([
      ['Aliens', ['a1'], 1],
      ['Chernobyl', ['s1', 's2'], 3],
    ])
  })

  it('le parti numerate di un film a episodi non sono doppioni', () => {
    const parti = ['01 - Magnetic Rose', '02 - Stink Bomb'].map((p, i) => video(`m${i}`, `Memories (1995) - ${p}.mkv`))
    const arch = new Map(parti.map((v) => [v.id, voce(v.id, { tmdb_id: 42994, media_type: 'movie', titolo: 'Memories' })]))
    expect(doppioni(parti, arch)).toEqual([])
  })

  it('fra i doppioni la versione migliore va in cima, anche se pesa meno', () => {
    const copie = [video('x1', 'Dune.2021.1080p.mp4', 9), video('x2', 'Dune.2021.2160p.HDR.mp4', 7)]
    const arch = new Map(copie.map((v) => [v.id, voce(v.id, { tmdb_id: 438631, media_type: 'movie', titolo: 'Dune' })]))
    expect(doppioni(copie, arch)[0].file.map((f) => f.id)).toEqual(['x2', 'x1'])
  })
})


describe('la Salute e i video di YouTube', () => {
  it('non sono «da riconoscere» né «senza italiano»: TMDB non li conosce, e i sottotitoli non li cerca nessuno', () => {
    const tubo: VideoFile = { ...video('loc-yt', 'Outlast [abcdefghijk].mp4'), categoria: 'YouTube' }
    const film = video('loc-f', 'Film.mp4')
    expect(daRiconoscere([tubo, film], new Map()).map((v) => v.id)).toEqual(['loc-f'])
    const esami = new Map([['loc-yt', { italiano: false } as EsameFile], ['loc-f', { italiano: false } as EsameFile]])
    expect(senzaItaliano([tubo, film], esami, new Map()).map((g) => g.chiave)).toEqual(['loc-f'])
  })
})
