import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./logFailure', () => ({ logFailure: () => () => {} }))

beforeEach(() => {
  vi.resetModules()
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
afterEach(() => vi.unstubAllGlobals())

const titoli = new Map([
  ['jf-1', 'SILENT HILL F Gameplay Walkthrough FULL GAME 100% [4K 60FPS PS5] - No Commentary'],
  ['jf-2', 'SILENT HILL F Gameplay Walkthrough Part 2'],
  ['jf-3', 'Rick Astley - Never Gonna Give You Up'],
])

describe('copertineGiochi', () => {
  it('un gioco si chiede una volta sola, anche con più video, e i video che non sono di giochi no', async () => {
    const { copertineGiochi } = await import('./copertineGiochi')
    const chiesta = vi.fn(async () => new Response(JSON.stringify({ url: 'https://cdn/sh.png', gioco: 'Silent Hill f' })))
    vi.stubGlobal('fetch', chiesta)
    const copertine = await copertineGiochi(titoli)
    expect(chiesta).toHaveBeenCalledTimes(1)
    expect(chiesta.mock.calls[0]).toEqual(['/api/copertina-gioco?nome=SILENT%20HILL%20F'])
    expect(Object.fromEntries(copertine)).toEqual({ 'jf-1': 'https://cdn/sh.png', 'jf-2': 'https://cdn/sh.png' })
    // La seconda volta viene dalla copia sul dispositivo.
    await copertineGiochi(titoli)
    expect(chiesta).toHaveBeenCalledTimes(1)
  })

  it('un gioco senza copertina si riprova dopo una settimana, non a ogni visita', async () => {
    const { copertineGiochi, copertinaRicordata } = await import('./copertineGiochi')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ url: null }))))
    expect((await copertineGiochi(titoli)).size).toBe(0)
    expect(copertinaRicordata('SILENT HILL F')).toBeNull()
    expect(copertinaRicordata('SILENT HILL F', Date.now() + 8 * 86_400_000)).toBeUndefined()
  })

  it('senza la chiave sul server si smette di chiedere', async () => {
    const { copertineGiochi } = await import('./copertineGiochi')
    const chiesta = vi.fn(async () => new Response('{}', { status: 503 }))
    vi.stubGlobal('fetch', chiesta)
    await copertineGiochi(new Map([...titoli, ['jf-4', 'SCORN Gameplay Walkthrough']]))
    expect(chiesta).toHaveBeenCalledTimes(1)
  })

  it('le copie di una scelta vecchia (copertine sbagliate o sgranate) si buttano: il gioco si chiede di nuovo', async () => {
    localStorage.setItem('ciak:copertine-giochi:v2', JSON.stringify({ 'silent hill f': { url: 'https://cdn/sbagliata.png', quando: Date.now() } }))
    localStorage.setItem('ciak:copertine-giochi:v3', JSON.stringify({ 'silent hill f': { url: 'https://cdn/sgranata.png', quando: Date.now() } }))
    localStorage.setItem('ciak:copertine-giochi', '{}')
    const { copertineGiochi } = await import('./copertineGiochi')
    const chiesta = vi.fn(async () => new Response(JSON.stringify({ url: 'https://cdn/giusta.png' })))
    vi.stubGlobal('fetch', chiesta)
    expect((await copertineGiochi(titoli)).get('jf-1')).toBe('https://cdn/giusta.png')
    expect(localStorage.getItem('ciak:copertine-giochi:v2')).toBeNull()
    expect(localStorage.getItem('ciak:copertine-giochi:v3')).toBeNull()
    expect(localStorage.getItem('ciak:copertine-giochi')).toBeNull()
  })
})
