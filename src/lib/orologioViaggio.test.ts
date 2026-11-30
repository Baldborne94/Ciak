import { describe, it, expect } from 'vitest'
import { orologioViaggio, PASSO_MASSIMO } from './orologioViaggio'

describe('orologioViaggio', () => {
  it('parte da zero e segue i fotogrammi regolari', () => {
    const avanza = orologioViaggio()
    expect(avanza(1000)).toBe(0)
    expect(avanza(1016)).toBe(16)
    expect(avanza(1033)).toBe(33)
  })

  it('un fotogramma in ritardo non fa saltare avanti il viaggio', () => {
    // Lo schermo intero che si apre: 250 ms senza fotogrammi.
    const avanza = orologioViaggio()
    avanza(0)
    avanza(16)
    expect(avanza(266)).toBe(16 + PASSO_MASSIMO)
    expect(avanza(282)).toBe(16 + PASSO_MASSIMO + 16)
  })
})
