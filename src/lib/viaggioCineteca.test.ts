import { beforeEach, describe, expect, it } from 'vitest'
import { dimenticaRitorno, haRitorno, leggiRitorno, leggiVistaVideoteca, salvaRitorno, salvaVistaVideoteca } from './viaggioCineteca'

// Come si entra e si esce dalla cineteca: la vista della videoteca scelta
// l'ultima volta, e il punto a cui tornare dopo il film.

function memoria(): Storage {
  const dati = new Map<string, string>()
  return {
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => void dati.set(k, v),
    removeItem: (k: string) => void dati.delete(k),
    clear: () => dati.clear(),
    key: () => null,
    get length() {
      return dati.size
    },
  }
}

beforeEach(() => {
  globalThis.localStorage = memoria()
  globalThis.sessionStorage = memoria()
})

describe('la vista della videoteca', () => {
  it('mai scelta è l’elenco; poi quella dell’ultima volta', () => {
    expect(leggiVistaVideoteca()).toBe('elenco')
    salvaVistaVideoteca('cineteca')
    expect(leggiVistaVideoteca()).toBe('cineteca')
    salvaVistaVideoteca('elenco')
    expect(leggiVistaVideoteca()).toBe('elenco')
  })

  it('un valore strano vale l’elenco', () => {
    localStorage.setItem('ciak:videoteca-vista', 'boh')
    expect(leggiVistaVideoteca()).toBe('elenco')
  })
})

describe('il ritorno in cineteca dopo il film', () => {
  const posa = { x: 120, z: -340, direzione: 1.2, inclinazione: 0 }

  it('si ricorda dove si era e cosa si cercava, finché non si torna', () => {
    expect(haRitorno()).toBe(false)
    salvaRitorno({ posa, cerca: 'alien' })
    expect(haRitorno()).toBe(true)
    expect(leggiRitorno()).toEqual({ posa, cerca: 'alien' })
    dimenticaRitorno()
    expect(leggiRitorno()).toBeNull()
  })

  it('anche senza posa (chi ha chiesto meno animazioni va dritto al film): si torna in cineteca, all’ingresso', () => {
    salvaRitorno({ posa: null, cerca: '' })
    expect(leggiRitorno()).toEqual({ posa: null, cerca: '' })
  })

  it('una posa scritta male non porta in un punto a caso', () => {
    sessionStorage.setItem('ciak:cineteca-ritorno', JSON.stringify({ posa: { x: 'a' }, cerca: 3 }))
    expect(leggiRitorno()).toEqual({ posa: null, cerca: '' })
    sessionStorage.setItem('ciak:cineteca-ritorno', 'non json')
    expect(leggiRitorno()).toBeNull()
  })
})
