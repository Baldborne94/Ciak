import { describe, it, expect } from 'vitest'
import { nitidezzaPer } from './salaNegozio'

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
