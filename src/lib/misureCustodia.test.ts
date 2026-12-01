import { describe, it, expect } from 'vitest'
import { misureCustodia, PROPORZIONE } from './misureCustodia'

describe('misureCustodia', () => {
  it('sul computer la custodia aperta (due facce affiancate) riempie lo schermo e ci sta, coi pulsanti sotto', () => {
    const { L, verticale } = misureCustodia(1440, 860)
    expect(verticale).toBe(false)
    expect(2 * L).toBeLessThanOrEqual(1440)
    expect(L * PROPORZIONE + 130).toBeLessThanOrEqual(860)
    // Grande: l'oggetto è l'interfaccia, non un riquadro in mezzo.
    expect(L * PROPORZIONE).toBeGreaterThan(860 * 0.7)
  })

  it('su uno schermo enorme non diventa un cartellone', () => {
    expect(misureCustodia(3840, 2160).L).toBe(560)
  })

  it('sul telefono in verticale si apre verso l’alto: due facce una sopra l’altra', () => {
    const { L, verticale } = misureCustodia(390, 844)
    expect(verticale).toBe(true)
    expect(L).toBeLessThanOrEqual(390 - 24)
    expect(2 * L * PROPORZIONE + 130).toBeLessThanOrEqual(844)
  })

  it('sul telefono girato resta affiancata', () => {
    expect(misureCustodia(844, 390).verticale).toBe(false)
  })
})
