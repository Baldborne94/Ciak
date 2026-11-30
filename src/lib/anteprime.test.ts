import { describe, it, expect } from 'vitest'
import { riquadroTrickplay, sorgenteAnteprime, tempoDaPuntatore, trickplayDa, type Trickplay } from './anteprime'

const grezzo = (w: number) => ({ Width: w, Height: (w * 9) / 16, TileWidth: 10, TileHeight: 10, ThumbnailCount: 250, Interval: 10000 })

describe('trickplayDa', () => {
  it('prende la sorgente giusta, coi trattini o senza, e la larghezza più piccola', () => {
    const t = trickplayDa({ 'aaaa-bbbb': { '640': grezzo(640), '320': grezzo(320) }, cccc: { '320': grezzo(320) } }, 'AAAABBBB', 'https://casa', 'ApiKey=t')
    expect(t).toMatchObject({ larghezza: 320, altezza: 180, colonne: 10, righe: 10, numero: 250, intervalloMs: 10000 })
    expect(t?.base).toBe('https://casa/Videos/AAAABBBB/Trickplay/320/')
    expect(t?.query).toBe('MediaSourceId=AAAABBBB&ApiKey=t')
  })
  it('senza anteprime per quella sorgente, niente', () => {
    expect(trickplayDa(undefined, 'a', 's', 'q')).toBeNull()
    expect(trickplayDa({ altra: { '320': grezzo(320) } }, 'a', 's', 'q')).toBeNull()
    expect(trickplayDa({ a: { '320': { ...grezzo(320), ThumbnailCount: 0 } } }, 'a', 's', 'q')).toBeNull()
  })
})

describe('riquadroTrickplay', () => {
  const t: Trickplay = { larghezza: 320, altezza: 180, colonne: 10, righe: 10, numero: 250, intervalloMs: 10000, base: 'B/', query: 'q' }
  it('trova il mosaico e la miniatura dentro', () => {
    expect(riquadroTrickplay(t, 0)).toEqual({ url: 'B/0.jpg?q', x: 0, y: 0 })
    // 125 secondi: miniatura 12, seconda riga, terza colonna.
    expect(riquadroTrickplay(t, 125)).toEqual({ url: 'B/0.jpg?q', x: 640, y: 180 })
    // 1000 secondi: miniatura 100, il secondo mosaico dall'inizio.
    expect(riquadroTrickplay(t, 1000)).toEqual({ url: 'B/1.jpg?q', x: 0, y: 0 })
  })
  it('oltre la fine resta sull’ultima miniatura', () => {
    expect(riquadroTrickplay(t, 99999).url).toBe('B/2.jpg?q')
    expect(riquadroTrickplay(t, -5)).toEqual({ url: 'B/0.jpg?q', x: 0, y: 0 })
  })
})

describe('tempoDaPuntatore', () => {
  it('in proporzione sulla barra, dentro i limiti', () => {
    expect(tempoDaPuntatore(50, 200, 3600)).toBe(900)
    expect(tempoDaPuntatore(-10, 200, 3600)).toBe(0)
    expect(tempoDaPuntatore(250, 200, 3600)).toBe(3600)
    expect(tempoDaPuntatore(50, 0, 3600)).toBe(0)
  })
})

describe('sorgenteAnteprime', () => {
  const t = { larghezza: 1 } as Trickplay
  it('dal server di casa solo il mosaico; dal disco il file stesso', () => {
    expect(sorgenteAnteprime(true, t, 'http://casa/stream')).toEqual({ tipo: 'trickplay', trickplay: t })
    expect(sorgenteAnteprime(true, null, 'http://casa/stream')).toBeNull()
    expect(sorgenteAnteprime(false, null, 'blob:x')).toEqual({ tipo: 'video', src: 'blob:x' })
    expect(sorgenteAnteprime(false, null, undefined)).toBeNull()
  })
})
