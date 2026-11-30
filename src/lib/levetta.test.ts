import { describe, it, expect } from 'vitest'
import { comandiDaLevetta, RAGGIO } from './levetta'

describe('comandiDaLevetta', () => {
  it('in su avanti, in giù indietro, di lato si gira', () => {
    expect(comandiDaLevetta(0, -RAGGIO).comandi).toEqual({ avanti: 1, lato: 0, gira: 0, corsa: true })
    expect(comandiDaLevetta(0, RAGGIO).comandi.avanti).toBe(-1)
    expect(comandiDaLevetta(RAGGIO, 0).comandi.gira).toBe(1)
    expect(comandiDaLevetta(-RAGGIO, 0).comandi.gira).toBe(-1)
  })

  it('a metà si va piano e non si corre; vicino al centro non ci si muove', () => {
    const meta = comandiDaLevetta(0, -RAGGIO / 2).comandi
    expect(meta.avanti).toBeGreaterThan(0.3)
    expect(meta.avanti).toBeLessThan(0.5)
    expect(meta.corsa).toBe(false)
    expect(comandiDaLevetta(2, -3).comandi).toEqual({ avanti: 0, lato: 0, gira: 0 })
  })

  it('il pomello resta nel cerchio, anche se il dito va oltre', () => {
    const { x, y, comandi } = comandiDaLevetta(0, -RAGGIO * 3)
    expect([x, y]).toEqual([0, -RAGGIO])
    expect(comandi.avanti).toBe(1)
  })
})
