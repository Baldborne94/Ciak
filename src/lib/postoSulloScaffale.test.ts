import { describe, it, expect } from 'vitest'
import { piuVicinoAlCentro, voloVerso } from './postoSulloScaffale'

describe('il posto sullo scaffale', () => {
  it('il volo sposta il centro e rimpicciolisce quanto serve', () => {
    // In mano: 400 × 500 al centro di uno schermo 1000 × 700. Sullo scaffale: 40 × 58 in alto a sinistra.
    expect(voloVerso({ left: 300, top: 100, width: 400, height: 500 }, { left: 80, top: 121, width: 40, height: 58 })).toEqual({ dx: -400, dy: -200, s: 0.1 })
    // Un rettangolo vuoto non fa sparire la custodia.
    expect(voloVerso({ left: 0, top: 0, width: 0, height: 0 }, { left: 10, top: 10, width: 10, height: 10 }).s).toBe(1)
  })

  it('fra più posti dello stesso titolo, quello che si vede più al centro', () => {
    const fuori = { left: -200, top: 100, width: 50, height: 70 }
    const lontano = { left: 900, top: 600, width: 50, height: 70 }
    const vicino = { left: 480, top: 330, width: 50, height: 70 }
    expect(piuVicinoAlCentro([fuori, lontano, vicino], 1000, 700)).toBe(2)
    expect(piuVicinoAlCentro([fuori, lontano], 1000, 700)).toBe(1)
  })

  it('nessuno che si veda (fuori dallo schermo, o senza misura): nessun posto', () => {
    expect(piuVicinoAlCentro([{ left: -200, top: 0, width: 50, height: 70 }, { left: 10, top: 10, width: 0, height: 0 }], 1000, 700)).toBeNull()
    expect(piuVicinoAlCentro([], 1000, 700)).toBeNull()
  })
})
