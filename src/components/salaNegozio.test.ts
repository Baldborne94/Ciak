import { describe, it, expect } from 'vitest'
import { nitidezzaPer, piano, pianoLieve } from './salaNegozio'

describe('nitidezzaPer', () => {
  it('due pixel veri per punto, su ogni schermo: al doppio dove ce n\'è uno, alla misura vera dove già ce ne sono due o più', () => {
    expect(nitidezzaPer(1)).toBe(2)
    // Un 4K con Windows al 150%: prima 2, cioè tre pixel per punto e nove
    // volte l'area; la memoria grafica finiva e le custodie lampeggiavano.
    expect(nitidezzaPer(1.5) * 1.5).toBeCloseTo(2)
    expect(nitidezzaPer(1.25) * 1.25).toBeCloseTo(2)
    expect(nitidezzaPer(2)).toBe(1)
    expect(nitidezzaPer(2.625)).toBe(1)
    expect(nitidezzaPer(3)).toBe(1)
  })
})

describe('pianoLieve', () => {
  it('un piano grande si disegna a un quarto per lato e si ingrandisce: stesso posto, stessa misura a schermo, un sedicesimo di memoria', () => {
    const vero = piano(100, 0, -500, 1680, 2440, { x: 90 })
    const lieve = pianoLieve(100, 0, -500, 1680, 2440, { x: 90 })
    expect(lieve.width).toBe(420)
    expect(lieve.height).toBe(610)
    // Centrato come prima: lo spostamento e il giro sono gli stessi, poi l'ingrandimento.
    expect(lieve.left).toBe(-210)
    expect(lieve.top).toBe(-305)
    expect(lieve.transform).toBe(`${vero.transform} scale(4)`)
  })

  it('la riduzione si sceglie: le pareti, con la fascia, solo a metà', () => {
    const parete = pianoLieve(0, 340, 0, 2440, 680, { y: 90 }, 2)
    expect(parete.width).toBe(1220)
    expect(String(parete.transform)).toMatch(/scale\(2\)$/)
  })
})
