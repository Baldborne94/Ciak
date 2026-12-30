import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Il service worker è uno script classico in public/, senza moduli: lo si
// esegue con un `self` finto e si guarda cosa fa. Qui si prova ciò che
// riguarda i film salvati in Ciak: la loro cache non deve sparire a un
// aggiornamento, e il worker non deve più mettersi in mezzo ai video.

const codice = readFileSync(resolve(__dirname, '../../public/sw.js'), 'utf8')

type Gestore = (evento: unknown) => void

function avviaWorker() {
  const gestori: Record<string, Gestore> = {}
  const self = {
    location: { origin: 'https://ciak.test' },
    addEventListener: (tipo: string, fn: Gestore) => (gestori[tipo] = fn),
    clients: { claim: vi.fn(async () => {}) },
    skipWaiting: vi.fn(),
  }
  // Una Cache API finta: una mappa per cache, quanto basta al worker.
  const cacheFinte = new Map<string, Map<string, Response>>()
  const caches = {
    open: async (nome: string) => {
      if (!cacheFinte.has(nome)) cacheFinte.set(nome, new Map())
      const m = cacheFinte.get(nome)!
      return {
        match: async (chiave: string) => m.get(chiave)?.clone() ?? undefined,
        put: async (chiave: string, res: Response) => void m.set(chiave, res),
        delete: async (chiave: string) => m.delete(chiave),
        keys: async () => [...m.keys()].map((k) => new Request('https://ciak.test' + k)),
      }
    },
    match: async () => undefined,
    keys: async () => [...cacheFinte.keys()],
    delete: async (nome: string) => cacheFinte.delete(nome),
  }
  const fetchFinto = vi.fn(async () => new Response('rete'))
  new Function('self', 'fetch', 'caches', codice)(self, fetchFinto, caches)
  return { gestori, caches, fetchFinto }
}

describe('service worker: film salvati in Ciak', () => {
  it('la cache dei film sopravvive all’attivazione di un worker nuovo', async () => {
    const { gestori, caches } = avviaWorker()
    await (await caches.open('ciak-film-v1')).put('/film-offline/loc-0123456789abcdef', new Response('0123456789'))
    await (await caches.open('ciak-v2')).put('/x', new Response(''))
    const attese: Promise<unknown>[] = []
    gestori.activate({ waitUntil: (p: Promise<unknown>) => attese.push(p) })
    await Promise.all(attese)
    expect(await caches.keys()).toContain('ciak-film-v1')
    expect(await caches.keys()).not.toContain('ciak-v2')
  })

  it('un vecchio indirizzo dei video di Drive non lo intercetta più', () => {
    const { gestori } = avviaWorker()
    const respondWith = vi.fn()
    gestori.fetch({ request: new Request('https://ciak.test/drive-video/1AbCdEfGhIjKlMn', { headers: { Range: 'bytes=0-' } }), respondWith })
    // Un file statico qualunque: cache-first, non più il proxy verso Drive.
    expect(respondWith).toHaveBeenCalledTimes(1)
    expect(codice).not.toMatch(/googleapis|drive-video|ciak:drive-token/)
  })
})

describe('service worker: il manifest dell’app installata', () => {
  it('non lo serve dalla cache: un manifest cambiato deve arrivare al telefono', () => {
    // Servito cache-first, il tablet ha tenuto per sempre il vecchio
    // "orientation": "portrait" e l'app installata non girava più in
    // orizzontale, anche dopo il deploy che lo toglieva.
    const { gestori } = avviaWorker()
    const respondWith = vi.fn()
    gestori.fetch({ request: new Request('https://ciak.test/manifest.webmanifest'), respondWith })
    expect(respondWith).not.toHaveBeenCalled()
  })

  it('un worker nuovo butta la cache dove era rimasto il manifest vecchio', async () => {
    const { gestori, caches } = avviaWorker()
    await (await caches.open('ciak-v3')).put('/manifest.webmanifest', new Response('{"orientation":"portrait"}'))
    const attese: Promise<unknown>[] = []
    gestori.activate({ waitUntil: (p: Promise<unknown>) => attese.push(p) })
    await Promise.all(attese)
    expect(await caches.keys()).not.toContain('ciak-v3')
  })
})

describe('service worker: l’icona nuova', () => {
  it('un worker nuovo butta la cache dove era rimasta l’icona vecchia', async () => {
    // ciak.svg e le icone PNG non cambiano nome quando cambiano: servite dalla
    // cache, il browser avrebbe mostrato il vecchio ciak per sempre.
    const { gestori, caches } = avviaWorker()
    await (await caches.open('ciak-v4')).put('/ciak.svg', new Response('<svg/>'))
    const attese: Promise<unknown>[] = []
    gestori.activate({ waitUntil: (p: Promise<unknown>) => attese.push(p) })
    await Promise.all(attese)
    expect(await caches.keys()).not.toContain('ciak-v4')
  })
})

describe('service worker: Supabase sul NAS', () => {
  it('tabelle e login sulla stessa origine passano sempre dalla rete', () => {
    // Sul NAS il server di Ciak inoltra Supabase: servite cache-first, le
    // risposte sarebbero rimaste quelle della prima lettura per sempre.
    const { gestori } = avviaWorker()
    const respondWith = vi.fn()
    gestori.fetch({ request: new Request('https://ciak.test/rest/v1/user_ratings?select=*'), respondWith })
    gestori.fetch({ request: new Request('https://ciak.test/auth/v1/user'), respondWith })
    expect(respondWith).not.toHaveBeenCalled()
  })
})

describe('service worker: le funzioni del server (/api)', () => {
  it('passano sempre dalla rete: una risposta vecchia restava per sempre', () => {
    // Le copertine dei giochi corrette sul server continuavano ad arrivare
    // sbagliate al browser (Death Stranding per il 2): il worker serviva
    // cache-first anche /api, quindi il catalogo, le sigle, le copertine.
    const { gestori } = avviaWorker()
    const respondWith = vi.fn()
    gestori.fetch({ request: new Request('https://ciak.test/api/copertina-gioco?nome=DEATH%20STRANDING%202'), respondWith })
    gestori.fetch({ request: new Request('https://ciak.test/api/tmdb?path=%2Ftv%2F1399'), respondWith })
    gestori.fetch({ request: new Request('https://ciak.test/api/sigle?tmdb_id=1&season=1&episode=1'), respondWith })
    expect(respondWith).not.toHaveBeenCalled()
  })

  it('un worker nuovo butta la cache dove erano rimaste le risposte di /api', async () => {
    const { gestori, caches } = avviaWorker()
    await (await caches.open('ciak-v5')).put('/api/copertina-gioco?nome=DEATH%20STRANDING%202', new Response('{"url":"vecchia"}'))
    const attese: Promise<unknown>[] = []
    gestori.activate({ waitUntil: (p: Promise<unknown>) => attese.push(p) })
    await Promise.all(attese)
    expect(await caches.keys()).not.toContain('ciak-v5')
  })

  it('elimina la cache con le vecchie texture PNG della corsia', async () => {
    const { gestori, caches } = avviaWorker()
    await (await caches.open('ciak-v6')).put('/corsia-vhs.png', new Response('png'))
    const attese: Promise<unknown>[] = []
    gestori.activate({ waitUntil: (p: Promise<unknown>) => attese.push(p) })
    await Promise.all(attese)
    expect(await caches.keys()).not.toContain('ciak-v6')
  })
})

describe('service worker: la pagina per quando la rete non c’è', () => {
  it('a ogni apertura si salva la pagina, anche quando il browser ne ha già letto la risposta', async () => {
    // La copia si faceva dentro una promessa, dopo aver dato la risposta alla
    // pagina: a quel punto il browser l'aveva già letta, e `clone` falliva
    // («Response body is already used»). La pagina offline non si salvava mai.
    const { gestori, caches } = avviaWorker()
    // Come nel browser: la cache si apre dopo che la pagina ha cominciato a
    // leggere la risposta.
    const apri = caches.open
    caches.open = (nome: string) => new Promise((r) => setTimeout(() => r(apri(nome)), 5))
    let risposta: Promise<Response> | null = null
    gestori.fetch({ request: { method: 'GET', url: 'https://ciak.test/streaming', mode: 'navigate' }, respondWith: (p: Promise<Response>) => (risposta = p) })
    expect(await (await risposta!).text()).toBe('rete')
    await new Promise((r) => setTimeout(r, 20))
    const salvata = await (await apri('ciak-v7')).match('/index.html')
    expect(await salvata?.text()).toBe('rete')
  })
})
