import { describe, it, expect } from 'vitest'
import { logoTitoloUrl, scegliLogo } from './images'

// Il logo del titolo al posto del testo: quale, fra quelli di TMDB.
describe('scegliLogo', () => {
  it('prima l’italiano, poi l’inglese, poi quelli senza lingua; fra pari il più votato', () => {
    const en = { file_path: '/en.png', iso_639_1: 'en', vote_average: 9 }
    const it = { file_path: '/it.png', iso_639_1: 'it', vote_average: 1 }
    const it2 = { file_path: '/it2.png', iso_639_1: 'it', vote_average: 5 }
    const muto = { file_path: '/muto.png', iso_639_1: null, vote_average: 10 }
    expect(scegliLogo([en, it, it2, muto])).toBe('/it2.png')
    expect(scegliLogo([muto, en])).toBe('/en.png')
    expect(scegliLogo([muto])).toBe('/muto.png')
  })

  it('un logo in un’altra lingua non si usa: meglio il titolo scritto', () => {
    expect(scegliLogo([{ file_path: '/ja.png', iso_639_1: 'ja' }])).toBeNull()
    expect(scegliLogo(undefined)).toBeNull()
  })

  it('uno stemma quasi quadrato non è un titolo', () => {
    expect(scegliLogo([{ file_path: '/stemma.png', iso_639_1: 'it', aspect_ratio: 1 }, { file_path: '/largo.png', iso_639_1: 'en', aspect_ratio: 2.5 }])).toBe('/largo.png')
  })
})

describe('logoTitoloUrl', () => {
  it('un SVG si chiede in PNG: alle misure ridotte TMDB lo serve solo così', () => {
    expect(logoTitoloUrl('/abc.svg')).toBe('https://image.tmdb.org/t/p/w500/abc.png')
    expect(logoTitoloUrl('/abc.png', 'w300')).toBe('https://image.tmdb.org/t/p/w300/abc.png')
    expect(logoTitoloUrl(null)).toBeNull()
  })
})
