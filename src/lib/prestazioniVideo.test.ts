import { describe, expect, it } from 'vitest'
import { controllaFluidita, secondiPronti } from './prestazioniVideo'

function campione(tempo: number, persi: number, buffer = 20, larghezza = 3840) {
  return { tempo, totale: tempo * 24, persi, buffer, larghezza, altezza: 2160, hls: undefined }
}

describe('fluidità 4K', () => {
  it('misura solo il tratto contiguo alla posizione corrente', () => {
    const intervalli = { length: 2, start: (i: number) => i * 50, end: (i: number) => i * 50 + 10 }
    expect(secondiPronti(6, intervalli)).toBe(4)
    expect(secondiPronti(30, intervalli)).toBe(0)
    expect(secondiPronti(58, intervalli)).toBe(2)
  })

  it('conta la perdita recente e non quella accumulata all’avvio', () => {
    const valuta = controllaFluidita()
    expect(valuta(campione(10, 100))).toBe(false)
    expect(valuta(campione(20, 100))).toBe(false)
    expect(valuta(campione(30, 115))).toBe(false)
    expect(valuta(campione(40, 130))).toBe(false)
    expect(valuta(campione(50, 145))).toBe(true)
  })

  it('una pausa, un salto, un campione sano o il buffer vuoto interrompono la serie', () => {
    for (const reset of [undefined, campione(150, 500), campione(40, 41), campione(40, 60, 2), campione(40, 60, 20, 1920)]) {
      const valuta = controllaFluidita()
      valuta(campione(10, 0))
      valuta(campione(20, 20))
      valuta(campione(30, 40))
      expect(valuta(reset)).toBe(false)
      expect(valuta(campione(50, 80))).toBe(false)
    }
  })
})
