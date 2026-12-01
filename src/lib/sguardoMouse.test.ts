import { describe, it, expect, beforeEach } from 'vitest'
import { CHIAVE_SENSIBILITA, leggiSensibilita, movimentoCredibile, ricorda } from './sguardoMouse'

// Dal PC del salotto: col puntatore catturato la vista saltava di colpo
// da una parte all'altra. Qui quali movimenti del mouse si credono.

describe('movimentoCredibile', () => {
  it('i movimenti normali passano, anche rapidi se ci si arriva per gradi', () => {
    expect(movimentoCredibile([], 3, -2)).toBe(true)
    expect(movimentoCredibile([], 40, 10)).toBe(true)
    expect(movimentoCredibile([], 100, 0)).toBe(true)
    expect(movimentoCredibile([20, 40, 70, 120], 200, 0)).toBe(true)
  })

  it('uno scatto che nessuna mano fa si scarta', () => {
    expect(movimentoCredibile([20, 40, 70, 120], 600, 0)).toBe(false)
    expect(movimentoCredibile([], -900, 300)).toBe(false)
  })

  it('da fermi, uno scatto grande all’improvviso si scarta', () => {
    expect(movimentoCredibile([0, 1, 0], 180, 0)).toBe(false)
    expect(movimentoCredibile([2, 3, 2], 0, -210)).toBe(false)
  })

  it('ricorda gli ultimi quattro', () => {
    expect(ricorda([1, 2, 3, 4], 3, 4)).toEqual([2, 3, 4, 5])
  })
})

describe('leggiSensibilita', () => {
  const memoria = new Map<string, string>()
  beforeEach(() => {
    memoria.clear()
    globalThis.localStorage = { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v) } as Storage
  })

  it('uno di partenza; la scelta del dispositivo, entro i limiti', () => {
    expect(leggiSensibilita()).toBe(1)
    memoria.set(CHIAVE_SENSIBILITA, '0.5')
    expect(leggiSensibilita()).toBe(0.5)
    memoria.set(CHIAVE_SENSIBILITA, '40')
    expect(leggiSensibilita()).toBe(3)
    memoria.set(CHIAVE_SENSIBILITA, 'rotto')
    expect(leggiSensibilita()).toBe(1)
  })
})
