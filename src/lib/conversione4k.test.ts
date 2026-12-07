import { beforeEach, describe, expect, it } from 'vitest'
import { CHIAVE_CONVERSIONE_4K, leggiConversione4k } from './conversione4k'
import { RICOSTRUIBILI } from './spazioLocale'

beforeEach(() => {
  const dati = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => void dati.set(k, v),
    removeItem: (k: string) => void dati.delete(k),
    clear: () => dati.clear(),
    key: () => null,
    length: 0,
  }
})

describe('leggiConversione4k', () => {
  it('spenta di partenza: senza accelerazione hardware un 4K convertito si ferma a caricare', () => {
    expect(leggiConversione4k()).toBe(false)
  })

  it('accesa dalle Impostazioni si rilegge', () => {
    localStorage.setItem(CHIAVE_CONVERSIONE_4K, 'true')
    expect(leggiConversione4k()).toBe(true)
    localStorage.setItem(CHIAVE_CONVERSIONE_4K, 'false')
    expect(leggiConversione4k()).toBe(false)
  })

  it('un valore che non si legge vale spenta, senza rompere il lettore', () => {
    localStorage.setItem(CHIAVE_CONVERSIONE_4K, '{rotto')
    expect(leggiConversione4k()).toBe(false)
    localStorage.setItem(CHIAVE_CONVERSIONE_4K, '"sì"')
    expect(leggiConversione4k()).toBe(false)
  })

  it('è una scelta, non una copia: fare posto in localStorage non la toglie', () => {
    expect(RICOSTRUIBILI.some((p) => CHIAVE_CONVERSIONE_4K.startsWith(p))).toBe(false)
  })
})
