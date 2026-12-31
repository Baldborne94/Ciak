import * as T from 'three'
import type { FilmCorsia } from './catalogo'
import { logFailure } from '../logFailure'

// Un solo atlante per la corsia. Prima si leggono tutti i titoli, poi arrivano le foto.
export function atlante(film: FilmCorsia[], limite: number, ridisegna: () => void, campione = false) {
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
    c.fillText('CIAK   /   ' + (film[i].supporto ?? 'VHS'), x + w / 2, y + 22, w - 8)
    c.fillStyle = '#fff'
    c.font = 'bold 15px sans-serif'
    const parole = titolo.match(/.{1,13}(?:\s|$)|\S{1,13}/g) ?? [titolo]
    parole.slice(0, 6).forEach((p, j) => c.fillText(p, x + w / 2, y + 52 + j * 17, w - 10))
  })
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
    while (!annullato && prossimo < film.length) {
      const i = prossimo++,
        url = film[i].poster
      if (!url) continue
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = url
      try {
        await img.decode()
        if (annullato) return
        c.drawImage(img, dx(i), dy(i), w, h)
        if (!timer) timer = window.setTimeout(aggiorna, campione ? 80 : 850)
      } catch {
        errori++
      }
    }
  }
  void Promise.all(Array.from({ length: 6 }, carica)).then(() => {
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
