import { describe, expect, it } from 'vitest'
import { LONTANO, moduliInVista } from './moduliInVista'
import type { Modulo, Posa, Rettangolo } from './negozio'

// Due gondole lungo z (da 0 a 1600), con la corsia fra loro a x 0..470:
// la faccia destra della prima (x = 0, guarda verso +x) e la sinistra della
// seconda (x = 470, guarda verso -x) danno sulla corsia di mezzo; le altre
// due facce danno sulle corsie esterne.
const gondole: Rettangolo[] = [
  { x0: -90, x1: 0, z0: 0, z1: 1600 },
  { x0: 470, x1: 560, z0: 0, z1: 1600 },
]
const modulo = (chiave: string, x: number, z: number, verso: 1 | -1): Modulo => ({ chiave, sezione: 'Film', blocchi: [], x, z, verso })
const moduli = [
  modulo('mezzo-sx', 0, 800, 1),
  modulo('mezzo-dx', 470, 800, -1),
  modulo('fuori-sx', -90, 800, -1),
  modulo('fuori-dx', 560, 800, 1),
  modulo('fondo', 0, 200, 1),
]
const posa = (x: number, z: number, direzione = 0): Posa => ({ x, z, direzione, inclinazione: 0 })
const visti = (p: Posa) => [...moduliInVista(p, { moduli, gondole })].sort()

describe('moduliInVista', () => {
  it('in una corsia si vedono solo le sue due facce: le altre stanno dietro le gondole', () => {
    expect(visti(posa(235, 900))).toEqual(['fondo', 'mezzo-dx', 'mezzo-sx'])
  })

  it('alle spalle ciò che non è vicino si spegne', () => {
    // Guardando verso l'ingresso (z crescente) la corsia è alle spalle.
    expect(visti(posa(235, 1500, Math.PI))).toEqual([])
    expect(visti(posa(235, 1500))).toEqual(['fondo', 'mezzo-dx', 'mezzo-sx'])
  })

  it('vicino si vede sempre, anche alle spalle: girandosi non compare in ritardo', () => {
    expect(visti(posa(235, 400, Math.PI))).toContain('fondo')
  })

  it('fuori dalle gondole si vedono anche le altre corsie, ma mai una faccia da dietro', () => {
    // All'ingresso, a destra di tutto: la faccia esterna della seconda gondola
    // e quelle che guardano verso destra; non la sinistra della corsia di mezzo.
    expect(visti(posa(700, 2100))).toEqual(['fondo', 'fuori-dx', 'mezzo-sx'])
  })

  it('oltre LONTANO niente', () => {
    expect(moduliInVista(posa(235, 200 + LONTANO + 1000), { moduli, gondole }).size).toBe(0)
  })
})
