import { describe, it, expect } from 'vitest'
import { paginaInterna, puoTornare } from './tornaIndietro'

describe('torna indietro', () => {
  it('c’è nelle pagine interne, non in quelle della barra in basso né nella videoteca', () => {
    for (const p of ['/title/movie/550', '/person/12', '/collection/8091', '/genre/movie/27', '/liste/abc', '/statistiche', '/settings', '/premi']) {
      expect(paginaInterna(p), p).toBe(true)
    }
    for (const p of ['/', '/search', '/diario', '/favorites', '/liste', '/lists/watchlist', '/streaming', '/streaming/salute', '/streaming/loc-1']) {
      expect(paginaInterna(p), p).toBe(false)
    }
  })

  it('torna alla pagina di prima solo se è di Ciak', () => {
    expect(puoTornare({ idx: 3 })).toBe(true)
    expect(puoTornare({ idx: 0 })).toBe(false)
    expect(puoTornare(null)).toBe(false)
    expect(puoTornare(undefined)).toBe(false)
  })
})
