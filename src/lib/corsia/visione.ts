import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tela, superficie } from './materiali'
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

export function visione(renderer: T.WebGLRenderer, ambiente: T.Texture, foto: T.Texture, n: number) {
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
  const copertina = foto.clone()
  const r = Math.floor(n / 6)
  copertina.offset.set(((n % 6) + 0.016) / 6, 1 - righe[r + 1] / 100 + 0.003)
  copertina.repeat.set(0.968 / 6, (righe[r + 1] - righe[r]) / 100 - 0.006)
  copertina.needsUpdate = true
  box(custodia, nero, 0, 0, 0, 1.39, 2.25, 0.31, 0.05)
  for (const z of [-0.156, 0.156]) box(custodia, grigio, 0, 0, z, 1.4, 2.26, 0.037, 0.018)
  box(
    custodia,
    new T.MeshPhysicalMaterial({ map: copertina, roughness: 0.46, clearcoat: 1, clearcoatRoughness: 0.16 }),
    0,
    0,
    0.175,
    1.34,
    2.19,
    0.018,
    0.009,
  )
  box(custodia, nero, -0.67, 0, 0, 0.085, 2.2, 0.35, 0.038)
  const dorso = scritta(custodia, titoli[n].toUpperCase(), -0.715, 0, 0, 1.79, 0.255, '#172547', '#fff0ad')
  dorso.rotation.set(0, -Math.PI / 2, Math.PI / 2, 'YXZ')
  const retro = tela(512, 832, (c) => {
    c.fillStyle = '#13243b'
    c.fillRect(0, 0, 512, 832)
    c.fillStyle = '#ffd064'
    c.font = 'italic bold 60px Arial'
    c.fillText(titoli[n].toUpperCase(), 24, 81, 462)
    c.drawImage(
      foto.image,
      ((n % 6) * foto.image.width) / 6,
      (righe[r] * foto.image.height) / 100,
      foto.image.width / 6,
      ((righe[r + 1] - righe[r]) * foto.image.height) / 100,
      27,
      118,
      202,
      320,
    )
    c.fillStyle = '#fff7e2'
    c.font = 'bold 22px Arial'
    const testo = [
      'CIAK VIDEO',
      'COLLEZIONE 1997',
      '',
      'Edizione noleggio',
      'Nastro magnetico',
      'PAL   /   Colore',
      '',
      'VHS    •    HI-FI',
      'STEREO',
    ]
    testo.forEach((v, i) => c.fillText(v, 252, 151 + i * 34, 228))
    c.fillStyle = '#e3b247'
    c.fillRect(24, 470, 462, 4)
    c.fillStyle = '#f9efd6'
    c.fillText('RIAVVOLGERE PRIMA DELLA RESTITUZIONE', 25, 530, 456)
    c.font = '18px Arial'
    c.fillText('Conservare al riparo dal calore e dai campi magnetici.', 25, 570, 460)
    c.fillRect(27, 640, 458, 139)
    c.fillStyle = '#101723'
    c.font = 'bold 32px monospace'
    c.fillText('CV-97-' + String(n + 1).padStart(3, '0'), 46, 726)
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
  const banco = new T.Group()
  set.add(banco)
  const piano = superficie('legno')
  piano.repeat.set(2, 3)
  box(
    banco,
    new T.MeshStandardMaterial({ map: piano, bumpMap: piano, bumpScale: 0.005, roughness: 0.47 }),
    0,
    -1.205,
    0,
    15,
    0.1,
    12,
  )
  box(banco, resina('#2e243c'), 0, 2, -2.5, 15, 7, 0.2)
  for (const x of [-1, 1]) {
    box(banco, pieno(x === 1 ? '#559aff' : '#f26146'), x * 2.52, 1, -2.35, 0.04, 5, 0.05)
    const lampada = new T.PointLight(x === 1 ? 0x3377ff : 0xff3225, 6, 4)
    lampada.position.set(x * 2.5, 0.4, -1.95)
    banco.add(lampada)
  }
  // La cassetta entra con lo sportellino verso le testine e le bobine in alto.
  box(nastro, nero, 0, 0, 0, 1.88, 0.245, 1.04, 0.032)
  box(nastro, grigio, 0, 0, -0.47, 1.89, 0.23, 0.14)
  for (const lato of [-1, 1]) {
    const x = lato * 0.52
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
        nastro,
        nero,
        x + 0.154 * Math.cos((i * Math.PI) / 3),
        0.158,
        0.03 + 0.154 * Math.sin((i * Math.PI) / 3),
        0.039,
        0.014,
        0.039,
      )
    for (let i = 0; i < 10; i++) box(nastro, grigio, lato * 0.91, 0.12, i * 0.068 - 0.31, 0.05, 0.009, 0.009)
  }
  scritta(nastro, 'VHS', 0, 0.128, 0, 0.39, 0.12).rotation.x = -Math.PI / 2
  scritta(nastro, titoli[n].toUpperCase(), 0, 0, 0.525, 1.38, 0.174, '#e6dbc4', '#161821')
  box(vcr, new T.MeshStandardMaterial({ map: superficie('legno') }), 0, -0.57, 0.1, 9, 0.14, 6)
  box(vcr, grigio, 0, 0, -1.34, 4.2, 0.83, 2.6, 0.04)
  box(vcr, nero, 0, 0.267, 0.02, 4.2, 0.27, 0.12)
  box(vcr, nero, 0, -0.283, 0.02, 4.2, 0.24, 0.12)
  for (const lato of [-1, 1]) {
    box(vcr, nero, lato * 1.56, 0, 0.02, 1.08, 0.38, 0.12)
    box(vcr, nero, lato * 1.6, -0.45, -0.24, 0.46, 0.09, 0.4)
    for (let i = 0; i < 9; i++) box(vcr, grigio, lato * 1.61, -0.12 + i * 0.026, 0.091, 0.65, 0.008, 0.01)
  }
  box(vcr, pieno('#030308'), 0, 0, -0.026, 2.04, 0.337, 0.02)
  const sportello = box(vcr, grigio, 0, 0, 0.056, 2, 0.316, 0.024)
  scritta(vcr, 'CIAK    VHS', -1.52, 0.279, 0.09, 0.78, 0.135)
  scritta(vcr, 'HI-FI    STEREO', 1.45, 0.279, 0.09, 0.87, 0.11)
  scritta(vcr, 'SP    0:00:00', 0, -0.283, 0.091, 1.13, 0.16, '#031313', '#72ffdf')
  for (let i = 0; i < 6; i++)
    box(vcr, i === 5 ? resina('#b02621') : alluminio, 0.89 + i * 0.19, -0.28, 0.104, 0.15, 0.075, 0.05)
  const led = box(vcr, pieno('#67ffad'), -0.81, -0.28, 0.101, 0.06, 0.025, 0.02)
  const key = new T.SpotLight(0xffdfb1, 55, 14, 1.08, 0.65)
  key.position.set(-2.6, 4.4, 3.5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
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
  const proiettore = new T.MeshBasicMaterial({ map: schermo.texture })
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
  const velluto = resina('#74122a', 0.95)
  for (let i = 0; i < 3; i++)
    for (let j = -6; j <= 6; j++)
      box(sala, velluto, (j + (i % 2) * 0.5) * 0.8, -1.87 + i * 0.09, 1 + i * 0.82, 0.77, 0.94, 0.33, 0.15)
  let via: number | null = null,
    frame = 0,
    rotazione = -0.34
  function disegna() {
    const t = via === null ? -1 : (performance.now() - via) / 1000
    const f = sequenza(t)
    const rapporto = renderer.domElement.clientWidth / renderer.domElement.clientHeight
    camera.aspect = rapporto
    camera.updateProjectionMatrix()
    custodia.visible = t < 0.88
    banco.visible = t < 0.88
    vcr.visible = t >= 0.88 && !f.sala
    nastro.visible = t >= 0 && !f.sala
    sala.visible = f.sala
    if (!f.sala) {
      custodia.rotation.set(0, rotazione * (1 - f.estrazione), 0)
      custodia.position.set(-3.6 * f.estrazione, 0, 0)
      const decollo = T.MathUtils.smoothstep(t, 0, 0.88)
      nastro.position.set(0, 0.4 * (1 - f.avvicina), -0.36 + 2.18 * decollo - 0.57 * f.avvicina - 1.84 * f.inserisci)
      nastro.rotation.set((Math.PI / 2 - 0.75 * decollo) * (1 - f.avvicina), 0, ((1 - decollo) * Math.PI) / 2, 'ZXY')
      const apertura = T.MathUtils.smoothstep(t, 1.66, 1.98) - T.MathUtils.smoothstep(t, 3.43, 3.61)
      sportello.scale.y = 1 - 0.99 * apertura
      sportello.position.y = 0.158 * apertura
      led.visible = t > 3.4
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
      const x = 2.4 * Math.cos(a * 0.26)
      pianeta.position.set(x, 0.22, -9 + 2 * Math.sin(a * 0.34))
      anelli.position.copy(pianeta.position)
      anelli.rotation.z = 0.26 + 0.23 * Math.sin(a * 0.28)
      cielo.rotation.z = a * 0.012
      cielo.position.z = 3 * Math.sin(a * 0.35)
      renderer.setRenderTarget(schermo)
      renderer.render(film, obiettivo)
      renderer.setRenderTarget(null)
      proiettore.color.setScalar(f.proiezione)
      camera.position.set(0, 0.22, 6.1 + Math.max(0, 1 / rapporto - 0.64) * 7.4)
      camera.lookAt(0, 0, 0)
    }
    renderer.render(set, camera)
    if (via !== null && t < 20 && !document.hidden) frame = requestAnimationFrame(disegna)
  }
  function aggiorna() {
    cancelAnimationFrame(frame)
    disegna()
  }
  document.addEventListener('visibilitychange', aggiorna)
  disegna()
  return {
    aggiorna,
    gira: (v: number) => {
      rotazione = v
      aggiorna()
    },
    play: () => {
      via = performance.now()
      aggiorna()
    },
    fine: () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', aggiorna)
      renderer.domElement.style.opacity = ''
      libera(set)
      libera(film)
      schermo.dispose()
    },
  }
}
