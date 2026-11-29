import { describe, it, expect } from 'vitest'
import { infoDaSorgente, sottotitoliDaChiedere } from './jellyfin'

// Un sottotitolo dentro un MKV Jellyfin lo estrae leggendo il file intero: per
// Interstellar IMAX (2 h 49, molti GB, una dozzina di tracce) chiederle tutte
// teneva il lettore su «Cerco i sottotitoli…» per mezz'ora.

const s = (indice: number, lingua: string | null, esterno = false, titolo = '', forzato = /forced/i.test(titolo)) => ({ indice, lingua, titolo, esterno, forzato })

describe('sottotitoliDaChiedere', () => {
  it('tutte quelle in italiano e in inglese, nessuna delle altre lingue', () => {
    // Quale sia la traccia intera lo dice il contenuto, che arriva solo
    // chiedendole (qualitaSottotitoli.ts).
    const scelti = sottotitoliDaChiedere([s(2, 'ita'), s(3, 'ita', false, 'Forced'), s(4, 'eng'), s(5, 'eng', false, 'SDH'), s(6, 'fre'), s(7, 'spa'), s(8, 'ger')])
    expect(scelti.map((x) => x.indice)).toEqual([2, 3, 4, 5])
  })

  it('al più quattro per lingua', () => {
    expect(sottotitoliDaChiedere([2, 3, 4, 5, 6, 7].map((i) => s(i, 'eng')))).toHaveLength(4)
  })

  it('prima il file accanto al video, che si legge subito, poi quello dentro', () => {
    expect(sottotitoliDaChiedere([s(2, 'ita'), s(9, 'ita', true)]).map((x) => x.indice)).toEqual([9, 2])
  })

  it('i sottotitoli forzati (solo le scritte in lingua straniera) vengono dopo la traccia intera', () => {
    expect(sottotitoliDaChiedere([s(3, 'ita', false, 'Forced'), s(2, 'ita', false, 'Italiano completo')]).map((x) => x.indice)).toEqual([2, 3])
    // Se c'è solo il forzato, meglio quello che niente.
    expect(sottotitoliDaChiedere([s(3, 'ita', false, 'Forced')]).map((x) => x.indice)).toEqual([3])
  })

  it('il forzato si riconosce anche dal segno nel file, non solo dal nome della traccia', () => {
    // Chernobyl: la traccia inglese segnata «forzata» nel file, col titolo
    // «English» e accanto al video, vinceva sull'inglese intero dentro il file.
    // Sullo schermo, quasi niente: solo i cartelli in russo.
    const info = infoDaSorgente({
      Id: 'x',
      Path: '/data/Serie tv/Chernobyl/Chernobyl.S01E03.mkv',
      MediaStreams: [
        { Index: 2, Type: 'Subtitle', Codec: 'subrip', Language: 'eng', Title: 'English', IsForced: true, IsExternal: true, IsTextSubtitleStream: true },
        { Index: 3, Type: 'Subtitle', Codec: 'subrip', Language: 'eng', Title: 'English', IsTextSubtitleStream: true },
        // Jellyfin scrive «Forced» nel titolo da mostrare, anche se il file non lo dice.
        { Index: 4, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', DisplayTitle: 'Italian - Forced', IsTextSubtitleStream: true },
        { Index: 5, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', Title: 'Italiano', IsTextSubtitleStream: true },
      ],
    })
    expect(info.sottotitoli.map((x) => [x.indice, x.forzato])).toEqual([
      [2, true],
      [3, false],
      [4, true],
      [5, false],
    ])
    expect(sottotitoliDaChiedere(info.sottotitoli).map((x) => x.indice)).toEqual([5, 4, 3, 2])
  })

  it('senza italiano né inglese, uno solo in un’altra lingua', () => {
    expect(sottotitoliDaChiedere([s(6, 'fre'), s(7, 'spa')]).map((x) => x.indice)).toEqual([6])
  })

  it('niente sottotitoli, niente da chiedere', () => {
    expect(sottotitoliDaChiedere([])).toEqual([])
  })
})
