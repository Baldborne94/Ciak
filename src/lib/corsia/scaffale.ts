import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tela, superficie, alone } from './materiali'
import { ritaglio, supporti, type Supporto } from './formati'
import { righe } from './scena'
import type { FilmCorsia } from './catalogo'

export const colori: Record<Supporto, string> = { VHS: '#241f25', DVD: '#41424d', 'Blu-ray': '#0857bc' }
export function cella(foto: T.Texture, i: number, personale: boolean, disco = false) {
  const m = foto.clone(),
    col = personale ? 30 : 6,
    r = Math.floor(i / col)
  const { y, h } = personale
    ? ritaglio(r, foto.image.height / Math.floor((foto.image.width / 30) * 1.48))
    : { y: 1 - righe[r + 1] / 100 + 0.003, h: (righe[r + 1] - righe[r]) / 100 - 0.006 }
  // Le copertine demo hanno il vecchio marchio VHS in basso.
  const taglio = !personale && disco ? 0.088 * h : 0
  m.offset.set(((i % col) + 0.016) / col, y + taglio)
  m.repeat.set(0.968 / col, h - taglio)
  m.needsUpdate = true
  return m
}
export function scaffale(scena: T.Scene, foto: T.Texture, film?: FilmCorsia[]) {
  const custodie: T.Mesh[] = [],
    moduli: T.Group[] = []
  const legno = new T.MeshStandardMaterial({ map: superficie('legno'), color: 0xb38a70, roughness: 0.48 })
  const bordo = new T.MeshStandardMaterial({ color: 0x28212a, metalness: 0.48, roughness: 0.34 })
  const ottone = new T.MeshStandardMaterial({ color: 0xf2b573, metalness: 0.68, roughness: 0.22 })
  function blocco(
    g: T.Object3D,
    m: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) {
    const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.022), m)
    o.position.set(x, y, z)
    o.receiveShadow = o.castShadow = true
    g.add(o)
    return o
  }
  const parete = new T.MeshStandardMaterial({ color: 0x231928, roughness: 0.8 })
  blocco(scena, parete, 44, 28, 0.2, 0, 0, -1.2)
  const ombra = new T.MeshBasicMaterial({
    map: alone(),
    color: 0x130c12,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  })
  const luce = new T.MeshBasicMaterial({ color: 0xfff2d2 })
  const riflesso = new T.MeshBasicMaterial({
    map: alone(),
    transparent: true,
    opacity: 0.36,
    blending: T.AdditiveBlending,
    color: 0xffbf79,
    depthWrite: false,
  })
  const file: T.Group[] = []
  for (let j = 0; j < 4; j++) {
    const g = new T.Group()
    scena.add(g)
    file.push(g)
    blocco(g, legno, 10, 0.16, 1.52, 0, -1.21, -0.18)
    blocco(g, bordo, 10, 0.12, 0.06, 0, -1.2, 0.59)
    blocco(g, ottone, 10, 0.012, 0.02, 0, -1.16, 0.625)
    blocco(g, luce, 9, 0.035, 0.065, 0, 1.36, 0.32)
    const bagliore = new T.Mesh(new T.PlaneGeometry(12, 0.65), riflesso)
    bagliore.position.set(0, 1.35, 0.38)
    g.add(bagliore)
  }
  for (let i = 0; i < (film?.length ?? 8); i++) {
    const s = film?.[i].supporto ?? supporti[i % 3]
    const g = new T.Group()
    scena.add(g)
    moduli.push(g)
    const altezza = s === 'VHS' ? 2.23 : s === 'DVD' ? 2.09 : 1.88
    const corpo = new T.MeshPhysicalMaterial({ color: colori[s], roughness: 0.28, clearcoat: 0.6 })
    const custodia = new T.Group()
    g.add(custodia)
    custodia.position.set(0, altezza / 2 + 0.058, 0.035 * (i % 4))
    custodia.rotation.set(-0.088, 0.042 * (((i * 7) % 5) - 2), 0)
    blocco(custodia, corpo, 1.41, altezza, s === 'VHS' ? 0.34 : 0.19, 0, 0, -(s === 'VHS' ? 0.17 : 0.095))
    const m = new T.MeshPhysicalMaterial({
      map: cella(foto, i, !!film, s !== 'VHS'),
      roughness: 0.49,
      clearcoat: 1,
      clearcoatRoughness: 0.19,
    })
    const faccia = new T.Mesh(new T.PlaneGeometry(1.33, altezza - (s === 'Blu-ray' ? 0.21 : 0.105)), m)
    faccia.position.set(0, s === 'Blu-ray' ? -0.05 : 0, 0.006)
    faccia.name = String(i)
    custodia.add(faccia)
    custodie.push(faccia)
    const contatto = new T.Mesh(new T.PlaneGeometry(2.1, 1.15), ombra)
    contatto.rotation.x = -Math.PI / 2
    contatto.position.set(0, 0.01, -0.05)
    g.add(contatto)
    const t = tela(512, 64, (c) => {
      c.fillStyle = s === 'Blu-ray' ? '#16467e' : s === 'DVD' ? '#423647' : '#842e24'
      c.fillRect(0, 0, 512, 64)
      c.fillStyle = '#fff4d8'
      c.font = 'bold 43px Arial'
      c.fillText(s.toUpperCase(), 20, 48)
      c.font = 'bold 37px monospace'
      c.fillText(film?.[i].anno?.toString() ?? 'CIAK', 388, 46)
    })
    const cartello = new T.Mesh(new T.PlaneGeometry(1.26, 0.158), new T.MeshBasicMaterial({ map: t }))
    cartello.position.set(0, -0.074, 0.65)
    g.add(cartello)
  }
  scena.add(new T.HemisphereLight(0xfff0de, 0xd1adcc, 1.38))
  const spot = new T.DirectionalLight(0xffe6c6, 1.82)
  spot.position.set(-3, 6, 6)
  spot.castShadow = true
  Object.assign(spot.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 })
  spot.shadow.camera.updateProjectionMatrix()
  spot.shadow.mapSize.set(1024, 1024)
  spot.shadow.normalBias = 0.009
  scena.add(spot)
  for (const l of [-1, 1]) {
    const neon = new T.PointLight(l === 1 ? 0x559dff : 0xff4865, 18, 8)
    neon.position.set(l * 3.6, 1, 1.8)
    scena.add(neon)
  }
  const lati = [-1, 1].map((l) => {
    const montante = new T.Group()
    scena.add(montante)
    blocco(montante, legno, 0.2, 16, 1.8, 0, 0, -0.22)
    blocco(montante, bordo, 0.16, 16, 0.04, 0, 0, 0.692)
    blocco(montante, ottone, 0.019, 16, 0.015, -0.05 * l, 0, 0.721)
    return montante
  })
  function disponi(camera: T.PerspectiveCamera) {
    const colonne = camera.aspect < 0.88 ? 2 : 4,
      righe = Math.ceil(moduli.length / colonne)
    lati.forEach((g, i) => (g.position.x = (i === 0 ? -1 : 1) * (colonne * 0.85 + 0.27)))
    const cima = (righe - 1) * 1.35
    file.forEach((g, j) => {
      g.visible = j < righe
      g.scale.x = (colonne * 1.7 + 0.4) / 10
      g.position.y = cima - j * 2.7
    })
    moduli.forEach((g, i) =>
      g.position.set(
        ((i % colonne) - (Math.min(colonne, moduli.length) - 1) / 2) * 1.69,
        cima - Math.floor(i / colonne) * 2.7 - 1.13,
        0,
      ),
    )
    camera.fov = 38
    camera.position.set(
      0,
      0.27,
      0.7 + Math.max(1.83 * righe, (0.93 * colonne) / camera.aspect) / Math.tan((19 * Math.PI) / 180),
    )
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }
  return { custodie, disponi }
}
