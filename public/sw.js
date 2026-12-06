// CineVault service worker — minimal, deploy-safe.
// Strategy:
//  - Navigations (HTML): network-first, fall back to cached shell when offline.
//    This guarantees users always get the latest deploy when online.
//  - Same-origin static assets (content-hashed JS/CSS/img): cache-first.
//  - Le locandine di TMDB: cache-first in una cache a parte, con un tetto.
//    Senza, offline la collezione si apre ma è una griglia di riquadri vuoti —
//    e una collezione di film senza copertine non si riconosce.
//  - Tutto il resto cross-origin (Supabase, Jellyfin…) e le funzioni del
//    server (/api, anche se sulla stessa origine) non si tocca: sono dati che
//    cambiano e richieste autenticate, non roba da cache muta.

// Cambiare il nome butta la cache vecchia all'attivazione: v4 per il manifest
// rimasto in v3 (vedi sotto, /manifest.webmanifest); v5 per l'icona nuova (il
// teschio col basco), perché ciak.svg e le PNG non hanno l'impronta nel nome e,
// servite cache-first, sarebbero rimaste il ciak vecchio per sempre; v6 per
// le risposte di /api rimaste lì (vedi sotto).
const CACHE = 'ciak-v6'
// I film salvati in Ciak per vederli offline. Una cache a parte, che
// sopravvive ai deploy come quella delle immagini: ributtarla vorrebbe dire
// perdere gigabyte a ogni aggiornamento dell'app. La legge la pagina.
const FILM_CACHE = 'ciak-film-v1'
const IMG_CACHE = 'ciak-img-v1'
// Circa la collezione di una persona più parecchio navigato: tenendone di più
// si evita di ri-scaricare le stesse locandine quando si sfoglia molto (anime,
// cartoni, cataloghi lunghi). Oltre il tetto si buttano le più vecchie: una
// cache che cresce senza fine se la prende il browser quando meno serve, di
// solito proprio offline. ~1000 locandine w342 stanno in qualche decina di MB.
const MAX_IMMAGINI = 1000

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/index.html', '/ciak.svg'])))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            // La cache delle immagini sopravvive ai deploy: le locandine non
            // cambiano, e ributtarle a ogni versione vanificherebbe l'offline.
            .filter((k) => k !== CACHE && k !== IMG_CACHE && k !== FILM_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)

  // Locandine e ritratti: cache-first, perché non cambiano mai e sono ciò che
  // rende riconoscibile la collezione quando la rete non c'è.
  if (url.hostname === 'image.tmdb.org') {
    event.respondWith(
      caches.open(IMG_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached
          return fetch(req).then((res) => {
            if (res.ok) {
              cache.put(req, res.clone()).then(() => sfoltisci(cache))
            }
            return res
          })
        }),
      ),
    )
    return
  }

  if (url.origin !== self.location.origin) return // don't touch APIs / Supabase
  // Sul NAS Supabase sta sulla stessa origine dell'app (il server di Ciak lo
  // inoltra): le sue risposte sono dati dell'utente, mai roba da cache.
  if (url.pathname.startsWith('/rest/v1/') || url.pathname.startsWith('/auth/v1/')) return
  // Le funzioni del server (catalogo, sigle, copertine dei giochi…) sulla
  // stessa origine: dati che cambiano, non file con l'impronta nel nome.
  // Servite cache-first restavano quelle della prima volta per sempre: una
  // copertina sbagliata, corretta sul server, al browser arrivava sbagliata.
  if (url.pathname.startsWith('/api/')) return

  // La versione pubblicata va chiesta sempre alla rete: servita dalla cache
  // direbbe per sempre che non c'è niente di nuovo.
  if (url.pathname === '/versione.json') return
  // Lo stesso per il manifest: non ha l'impronta nel nome come i file di
  // build, e servito dalla cache il telefono non vedeva mai le modifiche (il
  // tablet restava bloccato in verticale dopo che "portrait" era stato tolto).
  if (url.pathname === '/manifest.webmanifest') return

  // App navigations → network-first with offline fallback to the cached shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // La copia si fa subito: dentro la promessa la pagina aveva già
          // letto la risposta, `clone` falliva («body is already used») e la
          // pagina per quando la rete non c'è non si salvava mai.
          const copia = res.ok ? res.clone() : null
          if (copia) caches.open(CACHE).then((c) => c.put('/index.html', copia))
          return res
        })
        .catch(() => caches.match('/index.html').then((r) => r ?? caches.match('/'))),
    )
    return
  }

  // Static assets → cache-first, then populate the cache.
  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ??
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})

// Toglie le immagini più vecchie quando la cache supera il tetto. `keys()` le
// restituisce in ordine di inserimento, quindi le prime sono le più vecchie.
function sfoltisci(cache) {
  return cache.keys().then((chiavi) => {
    if (chiavi.length <= MAX_IMMAGINI) return
    return Promise.all(chiavi.slice(0, chiavi.length - MAX_IMMAGINI).map((k) => cache.delete(k)))
  })
}

// ── Web Push ────────────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const title = data.title || 'Ciak'
  const options = {
    body: data.body || 'Un titolo che aspettavi è uscito!',
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url: data.url || '/in-arrivo' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/in-arrivo'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if ('focus' in c) {
          c.navigate(url)
          return c.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})

