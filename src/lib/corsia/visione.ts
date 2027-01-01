import { postoSala } from './percorso'
import { stagione } from './cofanetti'
import { bancone, creaDisco } from './banco'
import { cella } from './scaffale'
import { colori } from './formati'
import { inventario, type Supporto } from './formati'
import { logFailure } from '../logFailure'
import { meccanica } from './meccanica'
import type { FilmCorsia } from './catalogo'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tela } from './materiali'
import { righe, titoli } from './scena'

export function sequenza(secondi: number) {
  const curva = (da: number, a: number) => T.MathUtils.smoothstep(secondi, da, a)
  return {
    estrazione: curva(0, 0.88),
    avvicina: curva(0.58, 1.66),
    inserisci: curva(1.95, 3.55),
    buio: curva(3.57, 4.24),
    sala: secondi >= 4.25,
    proiezione: curva(4.25, 5.3),
  }
}

export function libera(scena: T.Scene) {
  const materiali = new Set<T.Material>()
  scena.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points) {
      o.geometry.dispose()
      if (o instanceof T.InstancedMesh) o.dispose()
      materiali.add(o.material)
    }
    if (o instanceof T.Light) o.dispose()
  })
  for (const m of materiali) {
    for (const t of Object.values(m)) if (t instanceof T.Texture) t.dispose()
    m.dispose()
  }
}

export function visione(
  renderer: T.WebGLRenderer,
  ambiente: T.Texture,
  foto: T.Texture,
  n: number,
  reale: FilmCorsia | undefined,
  edizione: { s: Supporto; sfondo: T.CanvasTexture; origine?: T.Vector3; raccolta?: FilmCorsia },
) {
  const titolo = reale?.titolo ?? titoli[n]
  const supporto = edizione.s,
    disco = supporto !== 'VHS'
  const codice = inventario(reale?.id ?? titolo)
  const carica = new AbortController()
  let fine: (() => void) | undefined
  let silenzio: (() => void) | undefined
  const set = new T.Scene()
  set.environment = ambiente
  set.environmentIntensity = 0.55
  set.background = new T.Color('#100d16')
  const camera = new T.PerspectiveCamera(42, 1, 0.05, 60)
  const custodia = new T.Group(),
    nastro = new T.Group(),
    vcr = new T.Group(),
    sala = new T.Group()
  set.add(custodia, nastro, vcr, sala)
  const resina = (color: string, roughness = 0.38, metalness = 0.1) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const nero = resina('#16161b'),
    grigio = resina('#3b3c43', 0.34, 0.55),
    alluminio = resina('#b3b0a7', 0.23, 0.7)
  const pieno = (color: string) => new T.MeshBasicMaterial({ color })
  function oggetto(gr: T.Group, g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    gr.add(o)
    return o
  }
  function box(
    gr: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.014,
  ) {
    return oggetto(gr, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z)
  }
  function scritta(
    gr: T.Group,
    t: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    fondo = '#121216',
    colore = '#faf5ec',
  ) {
    const map = tela(512, 96, (c) => {
      c.fillStyle = fondo
      c.fillRect(0, 0, 512, 96)
      c.font = 'bold 64px Arial'
      c.fillStyle = colore
      c.textAlign = 'center'
      c.fillText(t, 256, 70, 485)
    })
    return oggetto(gr, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z)
  }
  const copertina = cella(foto, n, !!reale, disco)
  const r = Math.floor(n / (reale ? 30 : 6))
  const colonne = reale ? 30 : 6
  const altezze = reale
    ? Array.from(
        { length: foto.image.height / Math.floor((foto.image.width / 30) * 1.48) + 1 },
        (_, i) => (i * 100 * Math.floor((foto.image.width / 30) * 1.48)) / foto.image.height,
      )
    : righe

  const graffi = tela(512, 832, (c) => {
    c.fillStyle = '#444'
    c.fillRect(0, 0, 512, 832)
    for (let i = 0; i < 200; i++) {
      const x = (i * 787) % 512,
        y = (i * 269) % 832
      c.strokeStyle = i % 4 ? '#888' : '#bbb'
      c.lineWidth = 0.55
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.sin(i) * 17, y + Math.cos(i) * 48)
      c.stroke()
    }
  })
  // Le impronte alterano la riflessione della pellicola, lasciando leggibile la stampa.
  const superficie = graffi.image.getContext('2d') as CanvasRenderingContext2D
  for (const [x, y] of [
    [462, 518],
    [48, 728],
  ]) {
    superficie.strokeStyle = 'rgba(228,228,228,.32)'
    superficie.lineWidth = 1.4
    for (let i = 2; i < 37; i += 2) {
      superficie.beginPath()
      superficie.ellipse(x, y, i, 1.58 * i, 0.48, i * 0.14, 4.7 + i * 0.14)
      superficie.stroke()
    }
  }
  graffi.colorSpace = T.NoColorSpace
  const guscio = disco ? resina(colori[supporto], 0.23) : nero
  const anta = new T.Group()
  anta.position.set(-0.67, 0, 0.15)
  custodia.add(anta)
  for (const x of [-0.67, 0.67]) box(custodia, guscio, x, 0, -0.013, 0.044, 2.24, 0.31)
  for (const y of [-1.1, 1.1]) box(custodia, guscio, 0, y, 0, 1.39, 0.05, 0.31)
  for (const y of [-0.87, 0.87])
    oggetto(custodia, new T.CylinderGeometry(0.036, 0.036, 0.32, 16), grigio, -0.69, y, 0.151)
  box(custodia, grigio, 0, 0, -0.156, 1.4, 2.26, 0.037)
  box(
    anta,
    new T.MeshPhysicalMaterial({ color: '#adb6cb', transparent: true, opacity: 0.36, roughness: 0.17 }),
    0.67,
    0,
    0.006,
    1.4,
    2.26,
    0.037,
  )
  const stampa = box(
    anta,
    new T.MeshPhysicalMaterial({
      map: copertina,
      roughness: 0.47,
      clearcoat: 1,
      clearcoatRoughness: 0.2,
      clearcoatRoughnessMap: graffi,
    }),
    0.67,
    0,
    0.025,
    1.34,
    2.19,
    0.018,
    0.009,
  )
  if (disco) {
    custodia.scale.set(1.16, supporto === 'DVD' ? 0.97 : 0.89, 0.49)
    box(anta, guscio, 0.67, 1, 0.045, 1.39, 0.24, 0.036)
    scritta(
      anta,
      supporto === 'DVD' ? 'DVD  VIDEO' : 'Blu-ray  Disc',
      0.67,
      1,
      0.069,
      0.85,
      0.132,
      colori[supporto],
    )
    stampa.scale.y = 0.891
    stampa.position.y = -0.12
  }
  {
    const adesivo = scritta(anta, codice, 1.06, -0.915, 0.04, 0.47, 0.093, '#f1deb0', '#382028')
    adesivo.rotation.z = 0.057
  }
  box(custodia, guscio, -0.67, 0, 0, 0.085, 2.2, 0.35, 0.038)
  const dorso = scritta(custodia, titolo.toUpperCase(), -0.715, 0, 0, 1.79, 0.255, '#172547', '#fff0ad')
  dorso.rotation.set(0, -Math.PI / 2, Math.PI / 2, 'YXZ')
  const retro = tela(512, 832, (c) => {
    c.fillStyle = '#13243b'
    c.fillRect(0, 0, 512, 832)
    c.fillStyle = '#ffd064'
    c.font = 'italic bold 60px Arial'
    c.fillText(titolo.toUpperCase(), 24, 81, 462)
    c.drawImage(
      foto.image,
      ((n % colonne) * foto.image.width) / colonne,
      (altezze[r] * foto.image.height) / 100,
      foto.image.width / colonne,
      (((altezze[r + 1] - altezze[r]) * foto.image.height) / 100) * (!reale && disco ? 0.91 : 1),
      27,
      118,
      202,
      320,
    )
    c.fillStyle = '#fff7e2'
    c.font = 'bold 22px Arial'
    const testo = [
      'CIAK VIDEO',
      supporto,
      [reale?.anno, reale?.minuti ? reale.minuti + ' min' : ''].filter(Boolean).join('   /   '),
      reale?.dati?.genres.slice(0, 2).join(' • ') ?? '',
      '',
      reale?.dati?.directors[0] ? (reale.dati.episodes ? 'CREAZIONE' : 'REGIA') : '',
      reale?.dati?.directors[0] ?? '',
      '',
      codice,
    ]
    testo.forEach((v, i) => c.fillText(v, 252, 151 + i * 34, 228))
    c.fillStyle = '#e3b247'
    c.fillRect(24, 470, 462, 4)
    c.fillStyle = '#f9efd6'
    c.fillText(
      disco ? 'RIPORRE IL DISCO NELLA CUSTODIA' : 'RIAVVOLGERE PRIMA DELLA RESTITUZIONE',
      25,
      530,
      456,
    )
    c.font = '18px Arial'
    c.fillText(
      disco ? 'Maneggiare il disco dai bordi.' : 'Conservare al riparo dal calore e dai campi magnetici.',
      25,
      570,
      460,
    )
    if (reale?.dati?.cast?.length) c.fillText(reale.dati.cast.slice(0, 3).join('   •   '), 25, 605, 460)
    c.fillRect(27, 640, 458, 139)
    c.fillStyle = '#101723'
    c.font = 'bold 32px monospace'
    c.fillText(codice, 46, 726)
    for (let i = 0; i < 54; i++) c.fillRect(268 + i * 3.7, 666, 1 + ((i * 7) % 3), 86)
  })
  oggetto(
    custodia,
    new T.PlaneGeometry(1.33, 2.18),
    new T.MeshPhysicalMaterial({ map: retro, clearcoat: 1, roughness: 0.5 }),
    0,
    0,
    -0.179,
  ).rotation.y = Math.PI
  // La cassetta entra con lo sportellino verso le testine e le bobine in alto.
  const adesivo = scritta(anta, 'L. 5.000', 0.251, -0.887, 0.052, 0.377, 0.108, '#ecc766', '#41211e')
  adesivo.rotation.z = 0.09
  const raccolta = edizione.raccolta?.cofanetto
  const astuccio = new T.Group(),
    coperchio = new T.Group()
  let volume: T.Mesh | undefined
  if (raccolta && reale) {
    set.add(astuccio)
    astuccio.add(coperchio)
    coperchio.position.set(-0.86, 0, 0.52)
    const cartone = resina('#1c263d', 0.54)
    const oro = resina('#d4a554', 0.27, 0.64)
    box(astuccio, cartone, 0, 0, -0.46, 1.8, 2.4, 0.08)
    for (const y of [-1.17, 1.17]) box(astuccio, cartone, 0, y, 0, 1.8, 0.07, 1)
    for (const x of [-0.87, 0.87]) box(astuccio, cartone, x, 0, 0, 0.065, 2.4, 1)
    box(coperchio, cartone, 0.86, 0, 0, 1.8, 2.4, 0.07)
    box(coperchio, new T.MeshStandardMaterial({ map: copertina }), 0.86, 0, 0.046, 1.67, 2.28, 0.018)
    scritta(
      coperchio,
      'CIAK   /   ' + raccolta.tipo.toUpperCase(),
      0.86,
      -0.92,
      0.066,
      1.68,
      0.22,
      '#171a29',
      '#ffd283',
    )
    const chiave = (d: FilmCorsia) => (raccolta.tipo === 'Serie' ? stagione(d) : d.id)
    const volumi = [...new Set(raccolta.dischi.map(chiave))]
    const scelto = volumi.indexOf(chiave(reale))
    const quanti = Math.min(10, volumi.length),
      primo = Math.max(0, Math.min(volumi.length - quanti, scelto - 4))
    const larghezza = 1.652 / quanti
    for (let i = 0; i < quanti; i++) {
      const indice = primo + i
      const x = -0.826 + (i + 0.5) * larghezza
      const dorso = box(
        astuccio,
        indice === scelto ? oro : resina(i % 2 ? '#253356' : '#613641'),
        x,
        0,
        0,
        larghezza - 0.009,
        2.24,
        0.84,
      )
      const nome = volumi[indice]
      const testo = raccolta.tipo === 'Serie' ? nome : raccolta.dischi[indice].titolo
      const etichetta = scritta(
        astuccio,
        testo,
        x,
        0,
        0.427,
        1.94,
        Math.min(0.24, larghezza * 0.88),
        '#151927',
        '#f9d59e',
      )
      etichetta.rotation.z = Math.PI / 2
      dorso.attach(etichetta)
      if (indice === scelto) volume = dorso
    }
  }
  const aggiornaBanco = bancone(vcr, supporto)
  let sportello: T.Mesh | undefined, led: T.Mesh | undefined
  const bobine: T.Group[] = []
  if (disco) creaDisco(nastro, supporto, titolo, codice)
  else {
    box(nastro, nero, 0, 0, 0, 1.88, 0.245, 1.04, 0.032)
    box(nastro, grigio, 0, 0, -0.47, 1.89, 0.23, 0.14)

    for (const lato of [-1, 1]) {
      const x = lato * 0.52
      const bobina = new T.Group()
      bobina.position.set(x, 0, 0.03)
      bobine.push(bobina)
      nastro.add(bobina)
      box(
        nastro,
        new T.MeshPhysicalMaterial({
          color: '#ccddea',
          transparent: true,
          opacity: 0.22,
          clearcoat: 1,
          roughness: 0.12,
        }),
        x,
        0.182,
        0.03,
        0.59,
        0.009,
        0.575,
      )
      box(nastro, grigio, x, 0.124, 0.03, 0.61, 0.015, 0.59)
      for (const [rad, y, m] of [
        [0.28, 0.14, nero],
        [0.204, 0.15, resina('#e2ded1')],
        [0.105, 0.161, grigio],
        [0.067, 0.17, nero],
      ] as const)
        oggetto(nastro, new T.CylinderGeometry(rad, rad, 0.012, 48), m, x, y, 0.03)
      for (let i = 0; i < 6; i++)
        box(
          bobina,
          nero,
          0.154 * Math.cos((i * Math.PI) / 3),
          0.158,
          0.154 * Math.sin((i * Math.PI) / 3),
          0.039,
          0.014,
          0.039,
        )
      for (let i = 0; i < 10; i++)
        box(nastro, grigio, lato * 0.91, 0.12, i * 0.068 - 0.31, 0.05, 0.009, 0.009)
    }
    scritta(nastro, codice, 0, 0.128, 0, 0.39, 0.12).rotation.x = -Math.PI / 2
    scritta(nastro, titolo.toUpperCase(), 0, 0, 0.525, 1.38, 0.174, '#e6dbc4', '#161821')
    box(vcr, grigio, 0, 0, -1.34, 4.2, 0.83, 2.6, 0.04)
    box(vcr, nero, 0, 0.267, 0.02, 4.2, 0.27, 0.12)
    box(vcr, nero, 0, -0.283, 0.02, 4.2, 0.24, 0.12)
    for (const lato of [-1, 1]) {
      box(vcr, nero, lato * 1.56, 0, 0.02, 1.08, 0.38, 0.12)
      box(vcr, nero, lato * 1.6, -0.45, -0.24, 0.46, 0.09, 0.4)
      for (let i = 0; i < 9; i++) box(vcr, grigio, lato * 1.61, -0.12 + i * 0.026, 0.091, 0.65, 0.008, 0.01)
    }
    box(vcr, pieno('#030308'), 0, 0, -0.026, 2.04, 0.337, 0.02)
    sportello = box(vcr, grigio, 0, 0, 0.056, 2, 0.316, 0.024)
    scritta(vcr, 'CIAK    VHS', -1.52, 0.279, 0.09, 0.78, 0.135)
    scritta(vcr, 'HI-FI    STEREO', 1.45, 0.279, 0.09, 0.87, 0.11)
    for (let i = 0; i < 6; i++)
      box(vcr, i === 5 ? resina('#b02621') : alluminio, 0.89 + i * 0.19, -0.28, 0.104, 0.15, 0.075, 0.05)
    led = box(vcr, pieno('#67ffad'), -0.81, -0.28, 0.101, 0.06, 0.025, 0.02)
  }
  const key = new T.SpotLight(0xffdfb1, 55, 14, 1.08, 0.65)
  key.position.set(-2.6, 4.4, 3.5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 2
  key.shadow.normalBias = 0.006
  const contro = new T.PointLight(0x4984ff, 16, 8)
  contro.position.set(2, 2, -1)
  set.add(key, contro)
  const schermo = new T.WebGLRenderTarget(1024, 512)
  const film = new T.Scene(),
    obiettivo = new T.PerspectiveCamera(50, 2, 0.05, 90)
  const spazio = new T.Group()
  film.add(spazio)
  film.background = new T.Color('#040817')
  const stelle = new T.BufferGeometry()
  const pos = []
  for (let i = 0; i < 2400; i++) pos.push(Math.sin(i * 15.46) * 26, Math.sin(i * 32.722) * 14, -(i % 65) - 1)
  stelle.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  const cielo = new T.Points(stelle, new T.PointsMaterial({ color: 0xbcdcff, size: 0.043 }))
  spazio.add(cielo)
  const pianeta = oggetto(spazio, new T.SphereGeometry(2.15, 64, 48), resina('#579ce0'), 0, 0, -9)
  const sole = new T.DirectionalLight(0xffd0a6, 4)
  sole.position.set(-5, 2, -1)
  film.add(sole, new T.AmbientLight(0x6688dd, 0.18))
  const anelli = new T.Group()
  spazio.add(anelli)
  anelli.rotation.set(1.28, 0, 0.2, 'ZXY')
  for (let i = 0; i < 35; i++) {
    const rad = 2.7 + i * 0.048
    const m = pieno(i % 4 === 0 ? '#886a51' : '#eab77e')
    m.side = T.DoubleSide
    oggetto(anelli, new T.RingGeometry(rad, rad + 0.032, 160), m, 0, 0, 0)
  }
  const parete = resina('#120b1d')
  box(sala, parete, 0, 0, -0.25, 18, 10, 0.3)
  const proiettore = new T.MeshBasicMaterial({
    map: reale
      ? tela(1024, 512, (c) => {
          c.fillStyle = '#080916'
          c.fillRect(0, 0, 1024, 512)
          c.textAlign = 'center'
          c.font = '32px sans-serif'
          c.fillStyle = '#ffcb74'
          c.fillText('CIAK   /   IN PROIEZIONE', 512, 192)
          c.fillStyle = 'white'
          c.font = 'bold 64px sans-serif'
          c.fillText(titolo, 512, 300, 920)
        })
      : schermo.texture,
  })
  box(sala, proiettore, 0, 0.35, 0, 6, 3, 0.04)
  for (const lato of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const piega = oggetto(
        sala,
        new T.CylinderGeometry(0.156, 0.156, 7, 18),
        resina('#82162c', 0.85),
        lato * (3.25 + i * 0.23),
        0,
        0.15,
      )
      piega.castShadow = false
    }
    const l = new T.PointLight(0xff5524, 5, 4)
    l.position.set(lato * 3.4, 1.7, 1.5)
    sala.add(l)
  }
  const luciSala = new T.PointLight(0xffcf81, 0, 10)
  luciSala.position.set(0, 2.3, 4)
  sala.add(luciSala)
  for (const lato of [-1, 1])
    for (let i = 0; i < 5; i++) {
      box(sala, pieno('#e59943'), lato * 3.46, -1.69 + i * 0.09, 1 + i * 0.82, 0.095, 0.03, 0.19)
    }
  const sipario = sala.children.filter((o) => o instanceof T.Mesh && o.geometry instanceof T.CylinderGeometry)
  const polvere = new T.BufferGeometry()
  const granelli = []
  for (let i = 0; i < 500; i++)
    granelli.push(Math.sin(i * 37) * 2.8, Math.cos(i * 13) * 1.3 + 0.6, 0.3 + (i % 45) * 0.08)
  polvere.setAttribute('position', new T.Float32BufferAttribute(granelli, 3))
  const pulviscolo = new T.Points(
    polvere,
    new T.PointsMaterial({
      color: 0xffe6c2,
      size: 0.009,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  )
  sala.add(pulviscolo)
  const fascio = oggetto(
    sala,
    new T.ConeGeometry(2.9, 6.6, 48, 1, true),
    new T.MeshBasicMaterial({
      color: 0x9ec5ff,
      transparent: true,
      opacity: 0.048,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    0,
    0.93,
    3.4,
  )
  fascio.rotation.x = 1.36
  const tracking = oggetto(
    sala,
    new T.PlaneGeometry(6, 0.22),
    new T.MeshBasicMaterial({
      map: tela(512, 48, (c) => {
        for (let y = 0; y < 48; y++)
          for (let x = 0; x < 512; x += 3) {
            c.fillStyle = 'rgba(230,242,255,' + Math.random() * 0.75 + ')'
            c.fillRect(x, y, 3, 1)
          }
      }),
      transparent: true,
      depthWrite: false,
    }),
    0,
    0,
    0.03,
  )
  const velo = box(
    sala,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.1,
      map: tela(512, 256, (c) => {
        c.fillStyle = 'black'
        for (let i = 0; i < 256; i += 2) c.fillRect(0, i, 512, 1)
      }),
    }),
    0,
    0.35,
    0.024,
    6,
    3,
    0.002,
  )
  const velluto = resina('#74122a', 0.95)
  for (let i = 0; i < 3; i++)
    for (let j = -6; j <= 6; j++)
      box(sala, velluto, (j + (i % 2) * 0.5) * 0.8, -1.87 + i * 0.09, 1 + i * 0.82, 0.77, 0.94, 0.33, 0.15)
  const scalaCustodia = custodia.scale.clone()
  let esciDalBox: number | null = null
  const presa = performance.now()
  const durata = !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 430 : 0
  let via: number | null = null,
    frame = 0,
    rotazione = -0.34
  let manuale = false,
    limite = Infinity,
    posto = 0,
    attesa: (() => void) | undefined
  function disegna() {
    const tempo = via === null ? -1 : Math.min(limite, (performance.now() - via) / 1000)
    if (manuale && tempo === limite && attesa) {
      const mostra = attesa
      attesa = undefined
      mostra()
    }
    const t = tempo - 1.24
    const apri = T.MathUtils.smoothstep(tempo, 0.04, 1.15)
    anta.rotation.y = -apri * 2.85
    for (const bobina of bobine) bobina.rotation.y = 12 * T.MathUtils.smoothstep(t, 1.25, 3.7)
    if (fine && t > 6.48 && !document.hidden) {
      const vai = fine
      fine = undefined
      vai()
      return
    }
    const f = sequenza(t)
    const rapporto = renderer.domElement.clientWidth / renderer.domElement.clientHeight
    camera.aspect = rapporto
    camera.updateProjectionMatrix()
    custodia.visible = t < 0.88
    const solleva = durata && via === null ? T.MathUtils.smoothstep(performance.now() - presa, 0, durata) : 1
    const scarto =
      !raccolta || via !== null
        ? 4
        : esciDalBox === null
          ? durata
            ? Math.min(0.89, (performance.now() - presa) / 1000)
            : 0.89
          : durata
            ? 0.89 + (performance.now() - esciDalBox) / 1000
            : 4
    const estrai = T.MathUtils.smoothstep(scarto, 0.96, 1.68)
    astuccio.visible = scarto < 1.78
    if (astuccio.visible) {
      astuccio.position.set(0.32 - 3.9 * estrai, 0, -0.9)
      astuccio.rotation.y = -0.24 + (esciDalBox === null ? rotazione + 0.34 : 0)
      coperchio.rotation.y = -2.51 * T.MathUtils.smoothstep(scarto, 0.17, 0.89)
      if (volume) volume.position.z = 1.2 * T.MathUtils.smoothstep(scarto, 0.7, 1.3)
    }
    set.background = f.sala ? null : edizione.sfondo
    vcr.visible = t >= 0.88 && !f.sala
    nastro.visible = !f.sala && apri > 0.02
    sala.visible = f.sala
    if (!f.sala) {
      custodia.scale.copy(scalaCustodia)
      custodia.rotation.set(0, rotazione * (1 - apri), 0)
      custodia.position.set(0.56 * apri - 3.6 * f.estrazione, 0, 0)
      const decollo = T.MathUtils.smoothstep(t, 0, 0.88)
      if (edizione.origine && solleva < 1) {
        const k = 1 - solleva
        custodia.position.set(edizione.origine.x * 1.71 * rapporto * k, edizione.origine.y * 1.71 * k, 0)
        custodia.scale.multiplyScalar(1 - 0.68 * k)
      }
      if (scarto < 1.78) {
        custodia.visible = estrai > 0.12
        custodia.scale.multiplyScalar(estrai)
        custodia.position.set(0.23 * (1 - estrai), 0, 0.68 * (1 - estrai))
      }
      const vassoio = aggiornaBanco(t)
      nastro.position.set(
        0.56 * apri * (1 - decollo),
        0.4 * decollo * (1 - f.avvicina),
        -0.025 + 1.845 * decollo - 0.57 * f.avvicina - 1.84 * f.inserisci,
      )
      nastro.quaternion
        .copy(custodia.quaternion)
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, Math.PI / 2, 'ZXY')))
        .slerp(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.82 * (1 - f.avvicina)), decollo)
      {
        if (t < 0) {
          nastro.position.copy(custodia.position)
          nastro.position.z = -0.024
          nastro.scale.setScalar(solleva * 0.68 + 0.32)
        }
        if (disco) {
          nastro.quaternion
            .copy(custodia.quaternion)
            .multiply(
              new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), (Math.PI / 2) * (1 - decollo)),
            )
          if (t >= 0)
            nastro.position.set(
              0.56 * (1 - decollo),
              0.62 * decollo * (1 - T.MathUtils.smoothstep(t, 1.72, 2.38)),
              t < 1.72 ? 1.64 * decollo - 0.78 * f.avvicina : vassoio - 0.91,
            )
        }
      }
      const apertura = T.MathUtils.smoothstep(t, 1.66, 1.98) - T.MathUtils.smoothstep(t, 3.43, 3.61)
      if (sportello) {
        const a = apertura * Math.PI * 0.49
        sportello.rotation.x = a
        sportello.position.set(0, 0.158 * (1 - Math.cos(a)), 0.056 - 0.158 * Math.sin(a))
      }
      if (led) led.visible = t > 3.4
      const k = 1 - f.buio
      renderer.domElement.style.opacity = String(k)
      key.intensity = 55 * k
      contro.intensity = 16 * k
      set.environmentIntensity = 0.55 * k
      camera.position.set(
        0,
        1.88 * f.avvicina,
        4.45 + f.avvicina * 0.62 + Math.max(0, 1 / rapporto - 1) * (2.8 + f.avvicina * 2.7),
      )
      camera.lookAt(0, 0, 0.72 * f.avvicina)
    } else {
      renderer.domElement.style.opacity = String(f.proiezione)
      key.intensity = 0
      contro.intensity = 0
      set.environmentIntensity = 0.12
      const a = t - 4.25
      const e = T.MathUtils.smoothstep(a, 0.1, 1.6)
      sipario.forEach((piega, i) => {
        piega.position.x = (i < 12 ? -1 : 1) * (0.13 + (i % 12) * 0.268 + 3.12 * e)
      })
      pulviscolo.rotation.z = a * 0.028
      tracking.position.y = 1.7 - ((a * 3.6) % 2.8)
      tracking.visible = a < 1.6
      velo.visible = a < 2.2
      const x = 2.4 * Math.cos(a * 0.26)
      pianeta.position.set(x, 0.22, -9 + 2 * Math.sin(a * 0.34))
      anelli.position.copy(pianeta.position)
      anelli.rotation.z = 0.26 + 0.23 * Math.sin(a * 0.28)
      cielo.rotation.z = a * 0.012
      cielo.position.z = 3 * Math.sin(a * 0.35)
      if (!reale) {
        renderer.setRenderTarget(schermo)
        renderer.render(film, obiettivo)
        renderer.setRenderTarget(null)
      }
      proiettore.color.setScalar(f.proiezione)
      const vista = postoSala(durata ? a : 3, posto)
      luciSala.intensity = 16 * vista.luci
      camera.position.set(vista.x, vista.y, vista.z + Math.max(0, 1 / rapporto - 0.64) * 7.4)
      camera.lookAt(0, 0, 0)
    }
    renderer.render(set, camera)
    if (
      (scarto < (esciDalBox === null ? 0.89 : 1.78) ||
        solleva < 1 ||
        (via !== null && tempo < limite && t < 20)) &&
      !document.hidden
    )
      frame = requestAnimationFrame(disegna)
  }
  function aggiorna() {
    cancelAnimationFrame(frame)
    disegna()
  }
  if (reale?.hd) {
    const signal = carica.signal
    void fetch(reale.hd, { signal })
      .then(async (res) => {
        if (!res.ok) throw Error(String(res.status))
        const url = URL.createObjectURL(await res.blob())
        try {
          const img = new Image()
          img.src = url
          await img.decode()
          if (signal.aborted) return
          const hd = new T.Texture(img)
          hd.colorSpace = T.SRGBColorSpace
          hd.anisotropy = 4
          hd.needsUpdate = true
          const materiale = stampa.material as T.MeshPhysicalMaterial
          materiale.map = hd
          copertina.dispose()
          retro.image.getContext('2d')?.drawImage(img, 27, 118, 202, 320)
          retro.needsUpdate = true
          aggiorna()
        } finally {
          URL.revokeObjectURL(url)
        }
      })
      .catch((e) => {
        if (!signal.aborted) logFailure('Copertina HD')(e)
      })
  }
  document.addEventListener('visibilitychange', aggiorna)
  disegna()
  return {
    aggiorna,
    gira: (v: number) => {
      rotazione = v
      aggiorna()
    },
    estraiVolume() {
      esciDalBox = performance.now()
      aggiorna()
    },
    banco(mostra: () => void) {
      if (via !== null) return
      manuale = true
      limite = 1.24 + 1.69
      attesa = mostra
      via = performance.now()
      aggiorna()
    },
    inserimento(percentuale: number) {
      if (!manuale || attesa) return
      limite = 1.24 + 1.69 + 1.86 * T.MathUtils.clamp(percentuale / 100, 0, 1)
      via = performance.now() - limite * 1000 - 1
      aggiorna()
    },
    entra(sedile: number, vai?: () => void) {
      if (!manuale || limite < 4.78) return
      posto = sedile
      fine = vai
      via = performance.now() - limite * 1000
      limite = Infinity
      manuale = false
      aggiorna()
    },
    play: (vai?: () => void, suono = true) => {
      if (via !== null) return
      fine = vai
      if (suono) silenzio = meccanica(disco)
      via = performance.now()
      aggiorna()
    },
    fine: () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', aggiorna)
      carica.abort()
      silenzio?.()
      renderer.domElement.style.opacity = ''
      libera(set)
      libera(film)
      schermo.dispose()
    },
  }
}
