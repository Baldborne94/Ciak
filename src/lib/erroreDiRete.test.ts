import { describe, it, expect } from 'vitest'
import { eErroreDiRete, spiegaErroreDiRete } from './erroreDiRete'

describe('spiegaErroreDiRete', () => {
  it('riconosce come lo dicono i vari browser', () => {
    for (const m of ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed', 'TypeError: fetch failed']) expect(eErroreDiRete(m)).toBe(true)
    expect(eErroreDiRete('Invalid login credentials')).toBe(false)
  })

  it('sul NAS dice di accendere Tailscale, altrove di controllare la connessione', () => {
    expect(spiegaErroreDiRete('Failed to fetch', { suNas: true, inLinea: true })).toMatch(/Tailscale acceso su questo dispositivo/)
    expect(spiegaErroreDiRete('Failed to fetch', { suNas: false, inLinea: true })).toBe('Ciak non riesce a raggiungere il server: controlla la connessione e riprova.')
  })

  it('senza internet lo dice prima di tutto; gli altri errori restano com’erano', () => {
    expect(spiegaErroreDiRete('Failed to fetch', { suNas: true, inLinea: false })).toBe('Questo dispositivo non è collegato a internet: collegalo e riprova.')
    expect(spiegaErroreDiRete('Invalid login credentials', { suNas: true, inLinea: true })).toBe('Invalid login credentials')
  })
})
