import * as T from 'three'
import type { FilmCorsia } from './catalogo'
import { logFailure } from '../logFailure'

// Un solo atlante per la corsia. Prima si leggono tutti i titoli, poi arrivano le foto.
export function atlante(film: FilmCorsia[], limite: number, ridisegna: () => void, campione = false, carico?: { parallele: number; intervallo: number }) {
  const w = Math.min(120, Math.floor(limite / 36)),
    h = Math.floor(w * 1.48)
  const canvas = document.createElement('canvas')
  canvas.width = w * 30
  canvas.height = h * Math.ceil(film.length / 30)
  const c = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const dx = (i: number) => (i % 30) * w,
    dy = (i: number) => Math.floor(i / 30) * h
  film.forEach(({ titolo }, i) => {
    const x = dx(i),
      y = dy(i)
    c.fillStyle = ['#192438', '#4d2633', '#153741'][i % 3]
    c.fillRect(x, y, w, h)
    c.textAlign = 'center'
    c.fillStyle = '#ffdc8d'
    c.font = 'bold 11px sans-serif'
    c.fillText('CIAK   /   ' + (film[i].cofanetto ? 'BOX' : film[i].supporto ?? 'VHS'), x + w / 2, y + 22, w - 8)
    c.fillStyle = '#fff'
    c.font = 'bold 15px sans-serif'
    const parole = titolo.match(/.{1,13}(?:\s|$)|\S{1,13}/g) ?? [titolo]
    parole.slice(0, 6).forEach((p, j) => c.fillText(p, x + w / 2, y + 52 + j * 17, w - 10))
  })
  const gruppi = new Map<string, number[]>()
  film.forEach(({ poster }, i) => {
    if (!poster) return
    const posizioni = gruppi.get(poster) ?? []
    posizioni.push(i)
    gruppi.set(poster, posizioni)
  })
  const richieste = Array.from(gruppi)
  let annullato = false,
    errori = 0,
    prossimo = 0,
    timer = 0
  function aggiorna() {
    timer = 0
    texture.needsUpdate = true
    ridisegna()
  }
  async function carica() {
    while (!annullato && prossimo < richieste.length) {
      const [url, indici] = richieste[prossimo++]
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = url
      try {
        await img.decode()
        if (annullato) return
        // Una sola decodifica per tutti gli episodi della stessa serie.
        for (const i of indici) {
          c.drawImage(img, dx(i), dy(i), w, h)
          const sigla = film[i].episodio
          if (sigla) {
            c.fillStyle = '#101425ee'
            c.fillRect(dx(i), dy(i) + h * 0.83, w, h * 0.17)
            c.fillStyle = '#ffdc8d'
            c.font = 'bold ' + Math.floor(h * 0.113) + 'px Arial'
            c.fillText(sigla, dx(i) + w / 2, dy(i) + h * 0.955, w * 0.9)
          }
        }
        if (!timer) timer = window.setTimeout(aggiorna, carico?.intervallo ?? (campione ? 80 : 850))
      } catch {
        errori++
      }
    }
  }
  void Promise.all(Array.from({ length: carico?.parallele ?? 6 }, carica)).then(() => {
    if (!annullato && errori)
      logFailure('Locandine della corsia')(new Error(errori + ' immagini non disponibili'))
  })
  return {
    texture,
    chiudi() {
      annullato = true
      clearTimeout(timer)
      texture.dispose()
    },
  }
}
