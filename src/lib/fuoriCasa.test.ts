import { describe, expect, it, vi } from 'vitest'
import { CHIAVE_INDIRIZZO, diTailscale, indirizzoFuoriCasa, soloDiCasa } from './fuoriCasa'

vi.mock('./logFailure', () => ({ logFailure: () => () => {} }))

describe('soloDiCasa', () => {
  it('le reti di casa, il nome del NAS senza dominio e «.local» da fuori non rispondono', () => {
    expect(soloDiCasa('http://192.168.1.13:8899')).toBe(true)
    expect(soloDiCasa('http://10.0.0.5:8096')).toBe(true)
    expect(soloDiCasa('http://172.20.1.1:8096')).toBe(true)
    expect(soloDiCasa('http://bloodnas:8096')).toBe(true)
    expect(soloDiCasa('http://nas.local:8096')).toBe(true)
    expect(soloDiCasa('http://localhost:8096')).toBe(true)
  })

  it('gli indirizzi di Tailscale e quelli pubblici sì', () => {
    expect(soloDiCasa('https://bloodnas.tail1234.ts.net:8920')).toBe(false)
    expect(soloDiCasa('http://100.101.102.103:8096')).toBe(false)
    expect(soloDiCasa('https://jellyfin.esempio.it')).toBe(false)
    expect(soloDiCasa('non è un indirizzo')).toBe(false)
  })
})

describe('diTailscale', () => {
  it('il nome «…ts.net» o un 100.64–127.x.x', () => {
    expect(diTailscale('https://bloodnas.tail1234.ts.net:8444')).toBe(true)
    expect(diTailscale('http://100.64.0.1')).toBe(true)
    expect(diTailscale('http://100.200.0.1')).toBe(false)
    expect(diTailscale('http://192.168.1.13:8900')).toBe(false)
  })
})

describe('indirizzoFuoriCasa', () => {
  const archivio = () => {
    const dati = new Map<string, string>()
    return { getItem: (k: string) => dati.get(k) ?? null, setItem: (k: string, v: string) => void dati.set(k, v), dati }
  }

  it('aperto da Tailscale lo dice e se lo ricorda; aperto da casa dice quello ricordato', () => {
    const a = archivio()
    expect(indirizzoFuoriCasa('http://192.168.1.13:8900', a)).toBeNull()
    expect(indirizzoFuoriCasa('https://bloodnas.tail1234.ts.net:8444', a)).toBe('https://bloodnas.tail1234.ts.net:8444')
    expect(a.dati.get(CHIAVE_INDIRIZZO)).toBe('https://bloodnas.tail1234.ts.net:8444')
    expect(indirizzoFuoriCasa('http://192.168.1.13:8900', a)).toBe('https://bloodnas.tail1234.ts.net:8444')
  })
})
