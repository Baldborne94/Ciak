import { describe, it, expect, beforeEach, vi } from 'vitest'
import { adatto, attivaProfilo, esciDalProfilo, leggiProfilo, paginaPermessa, pinValido } from './profiloBambini'

beforeEach(() => {
  const dati = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => void dati.set(k, v),
    removeItem: (k: string) => void dati.delete(k),
  })
  vi.stubGlobal('window', { dispatchEvent: vi.fn() })
})

describe('profilo bambini', () => {
  it('si attiva con un PIN di quattro cifre, che non si salva in chiaro, e si esce solo con quello', async () => {
    expect(pinValido('12a4')).toBe(false)
    await expect(attivaProfilo(10, '12')).rejects.toThrow('quattro cifre')
    await attivaProfilo(10, '2468')
    const p = leggiProfilo()
    expect(p?.eta).toBe(10)
    expect(p?.impronta).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(p)).not.toContain('2468')
    expect(await esciDalProfilo('1111')).toBe(false)
    expect(leggiProfilo()).not.toBeNull()
    expect(await esciDalProfilo('2468')).toBe(true)
    expect(leggiProfilo()).toBeNull()
  })

  it('un titolo si vede solo con un’età nota entro il limite', () => {
    expect(adatto({ eta: 6 }, 10)).toBe(true)
    expect(adatto({ eta: 10 }, 10)).toBe(true)
    expect(adatto({ eta: 14 }, 10)).toBe(false)
    expect(adatto({ eta: null }, 14)).toBe(false)
    expect(adatto(undefined, 14)).toBe(false)
  })

  it('si aprono solo videoteca, Cineteca e lettore', () => {
    expect(paginaPermessa('/streaming')).toBe(true)
    expect(paginaPermessa('/streaming/cineteca')).toBe(true)
    expect(paginaPermessa('/streaming/loc-abc123')).toBe(true)
    expect(paginaPermessa('/streaming/jf-0600')).toBe(true)
    expect(paginaPermessa('/streaming/salute')).toBe(false)
    expect(paginaPermessa('/settings')).toBe(false)
    expect(paginaPermessa('/')).toBe(false)
  })
})
