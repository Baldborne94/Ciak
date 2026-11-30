import { describe, expect, it } from 'vitest'
import {
  coloriDaPalette,
  contrasto,
  paletteDaPixel,
  perAccento,
  perSfondo,
  variabiliLocandina,
  type Rgb,
} from './coloriLocandina'

// Pixel RGBA come in ImageData.data: `quanti` pixel del colore dato.
function pixel(...gruppi: [Rgb, number, number?][]): number[] {
  const out: number[] = []
  for (const [[r, g, b], quanti, alfa = 255] of gruppi) {
    for (let i = 0; i < quanti; i++) out.push(r, g, b, alfa)
  }
  return out
}

const TESTO: Rgb = [244, 244, 245]
const SFONDO: Rgb = [10, 10, 15]

describe('paletteDaPixel', () => {
  it('scarta il quasi nero e il quasi bianco, che non dicono niente della locandina', () => {
    const p = paletteDaPixel(pixel([[0, 0, 0], 500], [[250, 250, 250], 500], [[200, 30, 30], 20]))
    expect(p).toHaveLength(1)
    expect(p[0]).toEqual([200, 30, 30])
  })

  it('preferisce un colore saturo a un grigio poco più diffuso', () => {
    const p = paletteDaPixel(pixel([[120, 120, 120], 100], [[30, 60, 200], 80]))
    expect(p[0]).toEqual([30, 60, 200])
    expect(p[1]).toEqual([120, 120, 120])
  })

  it('il colore è la media vera dei pixel della casella, non il suo angolo', () => {
    const p = paletteDaPixel(pixel([[200, 40, 40], 10], [[210, 50, 50], 10]))
    expect(p).toEqual([[205, 45, 45]])
  })

  it('non ripete due colori quasi uguali, e si ferma a quanti ne servono', () => {
    const p = paletteDaPixel(
      pixel([[200, 30, 30], 50], [[190, 40, 35], 40], [[30, 160, 60], 30], [[40, 60, 200], 20], [[220, 200, 40], 10]),
      3,
    )
    expect(p).toHaveLength(3)
    expect(p[0]).toEqual([200, 30, 30])
    // Il rosso più scuro è troppo vicino al primo: al suo posto il verde.
    expect(p[1]).toEqual([30, 160, 60])
    expect(p[2]).toEqual([40, 60, 200])
  })

  it('ignora i pixel trasparenti', () => {
    expect(paletteDaPixel(pixel([[200, 30, 30], 50, 0]))).toEqual([])
  })

  it('una locandina in bianco e nero non ha palette', () => {
    expect(paletteDaPixel(pixel([[5, 5, 5], 100], [[240, 240, 240], 100]))).toEqual([])
  })
})

describe('contrasto', () => {
  it('bianco su nero è 21:1, un colore su sé stesso 1:1', () => {
    expect(contrasto([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 1)
    expect(contrasto([90, 20, 20], [90, 20, 20])).toBe(1)
  })
})

describe('perSfondo e perAccento', () => {
  it('scurisce un colore chiaro finché il testo ci si legge sopra (7:1)', () => {
    const giallo: Rgb = [240, 200, 60]
    const scuro = perSfondo(giallo)
    expect(contrasto(scuro, TESTO)).toBeGreaterThanOrEqual(7)
    // Stessa tinta: le proporzioni fra i canali restano quelle.
    expect(scuro[0]).toBeGreaterThan(scuro[1])
    expect(scuro[1]).toBeGreaterThan(scuro[2])
  })

  it('un colore già scuro resta com’è', () => {
    expect(perSfondo([40, 10, 10])).toEqual([40, 10, 10])
  })

  it('schiarisce un accento troppo scuro finché si vede sul fondo (3:1)', () => {
    const blu: Rgb = [20, 20, 120]
    const acceso = perAccento(blu)
    expect(contrasto(acceso, SFONDO)).toBeGreaterThanOrEqual(3)
    expect(acceso[2]).toBeGreaterThan(acceso[0])
  })
})

describe('coloriDaPalette', () => {
  it('senza colori, nessuna atmosfera: la scheda resta com’è', () => {
    expect(coloriDaPalette([])).toBeNull()
  })

  it('con un colore solo la sfumatura lo ripete, e l’accento è il più saturo', () => {
    const uno = coloriDaPalette([[200, 30, 30]])!
    expect(uno.sfondo[0]).toEqual(uno.sfondo[1])
    const tre = coloriDaPalette([[120, 110, 100], [30, 60, 200], [150, 140, 130]])!
    expect(tre.accento[2]).toBeGreaterThan(tre.accento[0])
    for (const c of tre.sfondo) expect(contrasto(c, TESTO)).toBeGreaterThanOrEqual(7)
  })

  it('le variabili CSS sono «r g b», come quelle del tema', () => {
    const vars = variabiliLocandina({ sfondo: [[1, 2, 3], [4, 5, 6]], accento: [7, 8, 9] })
    expect(vars).toEqual({ '--locandina-1': '1 2 3', '--locandina-2': '4 5 6', '--locandina-accento': '7 8 9' })
  })
})
