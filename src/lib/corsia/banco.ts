import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tela, superficie, alone } from './materiali'
import type { Supporto } from './formati'

export function bancone(vcr: T.Group, s: Supporto) {
  const disco = s !== 'VHS'
  function pezzo(
    g: T.Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.014,
  ) {
    const m = new T.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.27 })
    const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    g.add(o)
    return o
  }
  function targhetta(
    g: T.Group,
    testo: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    colore = '#eee4cc',
    fondo = '#0d1016',
  ) {
    const map = tela(512, 96, (c) => {
      c.fillStyle = fondo
      c.fillRect(0, 0, 512, 96)
      c.fillStyle = colore
      c.textAlign = 'center'
      c.font = 'bold 65px monospace'
      c.fillText(testo, 256, 71, 482)
    })
    const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  const legno = pezzo(vcr, '#cd9c72', 0, -0.59, -0.3, 18, 0.18, 9, 0.05)
  legno.material.map = superficie('legno')
  legno.material.map.repeat.set(3, 2)
  const ombra = new T.Mesh(
    new T.PlaneGeometry(6.7, 4.7),
    new T.MeshBasicMaterial({
      map: alone(),
      color: 0x100814,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  )
  ombra.rotation.x = -Math.PI / 2
  ombra.position.set(0, -0.495, -1.15)
  vcr.add(ombra)
  pezzo(vcr, '#28202d', 0, 2, -4.36, 20, 7, 0.2)
  for (let i = -6; i <= 6; i++) {
    pezzo(vcr, '#553f36', i * 1.35, 1.52, -4.18, 0.045, 4, 0.09)
  }
  targhetta(vcr, 'C I A K   /   VIDEO', 0, 1.19, -4.05, 4, 0.55, '#ffb0ac', '#321426')
  for (const x of [-1, 1]) {
    const fill = new T.PointLight(x < 0 ? 0xff416e : 0x4a9cff, 13, 6)
    fill.position.set(x * 3, 1.1, -2)
    vcr.add(fill)
  }
  const tv = new T.Group()
  vcr.add(tv)
  tv.position.set(-3.23, 0.38, -2.62)
  tv.rotation.y = 0.27
  pezzo(tv, '#272832', 0, 0, 0, 2.38, 1.76, 1.58, 0.12)
  const tubo = pezzo(tv, '#121d26', -0.12, 0.04, 0.74, 1.89, 1.4, 0.31, 0.16)

  tubo.material.roughness = 0.15
  tubo.material.emissive.set('#ffffff')
  tubo.material.emissiveMap = tela(512, 384, (c) => {
    const g = c.createRadialGradient(256, 165, 10, 256, 180, 296)
    g.addColorStop(0, '#266683')
    g.addColorStop(1, '#0a1a33')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 384)
    c.font = 'bold 34px monospace'
    c.fillStyle = '#abffe3'
    c.fillText('AV 1  ▸', 58, 91)
    c.fillStyle = '#00000044'
    for (let i = 0; i < 384; i += 4) c.fillRect(0, i, 512, 1)
  })
  pezzo(tv, '#8bd491', 0.99, -0.48, 0.8, 0.059, 0.034, 0.025).material.emissive.set('#56ee98')
  for (let i = 0; i < 12; i++) pezzo(tv, '#101119', 1, 0.55 - 0.055 * i, 0.8, 0.165, 0.018, 0.025)
  for (let i = 0; i < 4; i++) {
    const reso = new T.Group()
    vcr.add(reso)
    reso.position.set(3.21, -0.37 + 0.245 * i, -1.14)
    reso.rotation.y = 0.12 * i - 0.49
    pezzo(reso, i % 2 ? '#253149' : '#202025', 0, 0, 0, 1.74, 0.244, 1.16)
    targhetta(
      reso,
      ['ORBITA', 'OMBRA', 'NEON', 'FUGA'][i],
      0,
      0,
      0.587,
      1.52,
      0.185,
      '#ffdd9e',
      ['#822e20', '#16384f', '#3e203c', '#21463a'][i],
    )
  }
  pezzo(vcr, '#363138', 3.24, 0.05, -2.52, 0.045, 1.1, 0.03)
  pezzo(vcr, '#282125', 3.24, 0.63, -2.501, 1.35, 0.33, 0.06)
  targhetta(vcr, 'RESI', 3.24, 0.63, -2.46, 1.3, 0.28, '#221928', '#ffbd5b')
  const cassetto = new T.Group()
  vcr.add(cassetto)
  if (disco) {
    pezzo(vcr, s === 'DVD' ? '#a5a39d' : '#171e29', 0, -0.161, -1.31, 4.22, 0.55, 2.56, 0.038)
    pezzo(vcr, '#111217', 0, -0.136, 0.01, 4.19, 0.43, 0.09)
    for (const l of [-1, 1]) pezzo(vcr, '#121216', l * 1.63, -0.459, -0.31, 0.45, 0.082, 0.48)
    pezzo(cassetto, '#282932', 0, -0.073, -0.85, 1.86, 0.085, 1.78)
    pezzo(cassetto, s === 'DVD' ? '#bcbaba' : '#202b39', 0, -0.048, 0.04, 1.98, 0.175, 0.064)
    targhetta(
      cassetto,
      s === 'DVD' ? 'DVD   VIDEO' : 'Blu-ray  Disc',
      0,
      -0.046,
      0.075,
      0.85,
      0.11,
      s === 'DVD' ? '#242428' : '#b8e4ff',
      s === 'DVD' ? '#bababa' : '#202b39',
    )
    for (let i = 0; i < 3; i++) pezzo(vcr, '#9b9998', -1.77 + i * 0.22, -0.15, 0.077, 0.15, 0.058, 0.044)
  } else {
    for (let i = 0; i < 17; i++) pezzo(vcr, '#1a1920', -1.55 + i * 0.19, 0.419, -1.55, 0.09, 0.009, 1.13)
    targhetta(vcr, 'EJECT   ▲', -1.43, -0.278, 0.097, 0.58, 0.097)
  }
  const x = disco ? 1.52 : 0,
    y = disco ? -0.145 : -0.28
  const stop = targhetta(vcr, '– – : – –', x, y, 0.097, 0.96, 0.148, '#67d6bd', '#031313')
  const play = targhetta(vcr, 'PLAY 0:00:00', x, y, 0.097, 0.96, 0.148, '#8effd9', '#031313')
  return (t: number) => {
    stop.visible = t < 3.42
    play.visible = !stop.visible
    cassetto.position.z =
      1.77 * (T.MathUtils.smoothstep(t, 0.86, 1.62) - T.MathUtils.smoothstep(t, 2.44, 3.44))
    return cassetto.position.z
  }
}

export function creaDisco(gr: T.Group, s: Supporto, titolo: string, codice: string) {
  const map = tela(768, 768, (c) => {
    const g = c.createConicGradient(0, 384, 384)
    ;['#afbbca', '#faf7e5', '#a5dce1', '#cca9d4', '#aebccd', '#f7f1e7', '#86bdbb', '#afbbca'].forEach(
      (col, i) => g.addColorStop(i / 7, col),
    )
    c.fillStyle = g
    c.fillRect(0, 0, 768, 768)
    c.fillStyle = s === 'DVD' ? '#39253b' : '#124583'
    c.beginPath()
    c.arc(384, 384, 359, 0, 2 * Math.PI)
    c.fill()
    c.textAlign = 'center'
    c.fillStyle = '#ffedcd'
    c.font = 'italic bold 62px Arial'
    c.fillText(titolo, 384, 220, 532)
    c.font = 'bold 38px Arial'
    c.fillText(s, 384, 570)
    c.font = '24px monospace'
    c.fillText(codice, 384, 615)
    c.strokeStyle = g
    c.lineWidth = 28
    c.beginPath()
    c.arc(384, 384, 97, 0, 2 * Math.PI)
    c.stroke()
  })
  const geo = new T.RingGeometry(0.086, 0.76, 112)
  const o = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ map, metalness: 0.32, roughness: 0.32, side: T.DoubleSide }),
  )
  o.rotation.x = -Math.PI / 2
  o.castShadow = true
  gr.add(o)
}
