import { describe, it, expect } from 'vitest'
import { bollinoQualita, pesoQualita, qualitaDaNome } from './qualitaVideo'

// La qualità dal nome del file: risoluzione e HDR come le scrivono le release.

describe('qualitaDaNome', () => {
  it('legge la risoluzione e l’HDR dal nome, comunque separati', () => {
    expect(qualitaDaNome('Alien.1979.2160p.UHD.BluRay.HDR10.mkv')).toEqual({ risoluzione: '4K', hdr: true })
    expect(qualitaDaNome('Dune (2021) [1080p] x265.mp4')).toEqual({ risoluzione: '1080p', hdr: false })
    expect(qualitaDaNome('B99 S07E02 720p WEB-DL.mp4')).toEqual({ risoluzione: '720p', hdr: false })
    expect(qualitaDaNome('Shogun.S01E01.Dolby.Vision.2160p.mp4')).toEqual({ risoluzione: '4K', hdr: true })
    expect(qualitaDaNome('Vecchio.Film.DVDRip.avi')).toEqual({ risoluzione: 'SD', hdr: false })
  })

  it('senza indizi non inventa: un titolo che contiene «4k» dentro una parola non conta', () => {
    expect(qualitaDaNome('Song.of.the.Sea.2014.mp4')).toEqual({ risoluzione: null, hdr: false })
    expect(qualitaDaNome('Pac4king.mp4').risoluzione).toBeNull()
  })
})

describe('bollinoQualita e pesoQualita', () => {
  it('il bollino: 4K, HD per 1080p e 720p, HDR accanto; niente se non si sa', () => {
    expect(bollinoQualita({ risoluzione: '4K', hdr: true })).toBe('4K HDR')
    expect(bollinoQualita({ risoluzione: '720p', hdr: false })).toBe('HD')
    expect(bollinoQualita({ risoluzione: 'SD', hdr: false })).toBeNull()
    expect(bollinoQualita({ risoluzione: null, hdr: false })).toBeNull()
  })

  it('il peso ordina dal migliore: 4K HDR, 4K, 1080p, 720p; chi tace vale SD', () => {
    const pesi = ['4K HDR', '4K', '1080p', '720p', 'muto'].map((n) =>
      pesoQualita(n === 'muto' ? { risoluzione: null, hdr: false } : { risoluzione: n.startsWith('4K') ? '4K' : (n as '1080p'), hdr: n.endsWith('HDR') }),
    )
    expect([...pesi].sort((a, b) => b - a)).toEqual(pesi)
  })
})
