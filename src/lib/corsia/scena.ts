import { supporti, type Supporto } from './formati'
import { colori } from './formati'
import * as T from 'three'
import { alone, insegna, superficie } from './materiali'

export const titoli = [
  'Fuga',
  'Estate',
  'Orbita',
  'Ombra',
  'L’isola',
  'Campioni',
  'Buio',
  'In due',
  'Sospetto',
  'Vetta',
  'Il duello',
  'Neon',
  'Distretto 7',
  'Oceano',
  'Billy',
  'Vulcano',
  'Alibi',
  'Parigi',
  'Titano',
  'Indizi',
  'In viaggio',
  'Turbo',
  'Amazzonia',
  'L’impero',
]
export const righe = [0, 26.5, 53, 78.2, 100]

export function allestisci(
  scena: T.Scene,
  foto: T.Texture,
  reali?: { texture: T.Texture; totale: number; film?: { supporto?: Supporto; cofanetto?: unknown }[] },
) {
  scena.background = new T.Color(0x181329)
  scena.fog = new T.FogExp2(0x23152d, 0.043)
  const venatura = superficie('legno')
  const legno = new T.MeshStandardMaterial({
    map: venatura,
    roughness: 0.49,
    bumpMap: venatura,
    bumpScale: 0.004,
  })
  const opaco = new T.MeshLambertMaterial()
  const plastica = new T.MeshStandardMaterial({ roughness: 0.29, metalness: 0.09 })
  const luce = new T.MeshBasicMaterial()
  const stampa = new T.MeshPhysicalMaterial({
    map: foto,
    roughness: 0.52,
    clearcoat: 1,
    clearcoatRoughness: 0.19,
  })
  const piano = new T.PlaneGeometry()
  const cubo = new T.BoxGeometry()
  const veli = new T.MeshBasicMaterial({
    map: alone(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const ombra = new T.MeshBasicMaterial({
    map: veli.map,
    transparent: true,
    depthWrite: false,
    opacity: 0.91,
  })
  const etichette = new Map(
    supporti.map((s, i) => [
      s,
      new T.MeshBasicMaterial({ map: insegna(s, ['#882b22', '#453a50', '#10467c'][i], '#fff4d8') }),
    ]),
  )
  const gusci = plastica.clone()
  const indici = new Map<T.BufferGeometry, number[]>()
  let corpi = 0
  const lotti = new Map<T.Material, Map<T.BufferGeometry, { matrice: T.Matrix4; colore: T.Color }[]>>()
  const copertine: T.InstancedMesh[] = []
  const locandine: T.BufferGeometry[] = titoli.map((_, i) => {
    const g = piano.clone()
    const uv = g.getAttribute('uv')
    const r = Math.floor(i / 6)
    for (let k = 0; k < 4; k++)
      uv.setXY(
        k,
        ((i % 6) + 0.015 + 0.97 * uv.getX(k)) / 6,
        1 - righe[r + 1 - uv.getY(k)] / 100 + (uv.getY(k) ? -0.003 : 0.003),
      )
    if (i % 3 !== 0)
      for (let k = 0; k < 4; k++)
        if (uv.getY(k) < 1 - righe[r] / 100 - 0.01)
          uv.setY(k, uv.getY(k) + (0.088 * (righe[r + 1] - righe[r])) / 100)
    return g
  })
  const vhs = stampa.clone()
  const faccia = piano.clone()
  const posti: number[] = []
  if (reali) {
    vhs.map = reali.texture
    // L'indice della casella è per istanza, senza un materiale per ogni film.
    vhs.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute vec2 casella;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\nvMapUv=(casella+vec2(.02)+uv*.96)/vec2(30.,' +
            Math.ceil(reali.totale / 30) +
            '.);',
        )
    }
  }
  const tmp = new T.Object3D()
  function pezzo(
    m: T.Material,
    colore: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    giro = 0,
    g: T.BufferGeometry = cubo,
    inclinazione = 0,
  ) {
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    tmp.rotation.set(inclinazione, giro, 0, 'YXZ')
    tmp.updateMatrix()
    if (!lotti.has(m)) lotti.set(m, new Map())
    const lotto = lotti.get(m)!
    if (!lotto.has(g)) lotto.set(g, [])
    lotto.get(g)!.push({ matrice: tmp.matrix.clone(), colore: new T.Color(colore) })
  }
  const bianco = '#ffffff',
    nero = '#171622',
    oro = '#edac45',
    rosso = '#aa172c'
  function targa(t: string, x: number, y: number, z: number, w: number, h: number, giro = 0, neon = false) {
    pezzo(
      new T.MeshBasicMaterial({
        map: insegna(t, neon ? '#2a0f24' : '#131e3c', neon ? '#ff3658' : '#ffce65', neon),
      }),
      bianco,
      x,
      y,
      z,
      w,
      h,
      1,
      giro,
      piano,
    )
  }
  const tessuto = superficie('moquette')
  pezzo(
    new T.MeshStandardMaterial({ map: tessuto, bumpMap: tessuto, bumpScale: 0.013, roughness: 1 }),
    bianco,
    0,
    0,
    -2,
    7,
    14,
    1,
    0,
    piano,
    -Math.PI / 2,
  )
  pezzo(
    new T.MeshLambertMaterial({ map: superficie('soffitto') }),
    bianco,
    0,
    3.18,
    -2,
    7,
    14,
    1,
    0,
    piano,
    Math.PI / 2,
  )
  scena.add(new T.HemisphereLight(0xffefd7, 0x9696d0, 0.69))
  for (const z of [3, 0, -3, -6]) {
    const lampada = new T.SpotLight(z === 0 || z === -6 ? 0xffe6c6 : 0xfff9ee, 10, 5.8, 1.29, 0.43, 1.85)
    lampada.position.set(0, 3.01, z)
    lampada.target.position.set(0, 0, z)
    lampada.castShadow = true
    lampada.shadow.mapSize.set(1024, 1024)
    lampada.shadow.camera.near = 0.25
    lampada.shadow.normalBias = 0.003
    lampada.shadow.radius = 2
    lampada.shadow.bias = -0.00015
    scena.add(lampada, lampada.target)
    const rimbalzo = new T.PointLight(0xffedcd, 0.59, 2.1)
    rimbalzo.position.set(0, 2.5, z)
    scena.add(rimbalzo)
    pezzo(opaco, '#706c68', 0, 3.12, z, 0.68, 0.11, 1.86)
    pezzo(luce, '#fff6de', 0, 3.054, z, 0.62, 0.03, 1.8)
    for (let k = -8; k <= 8; k++) pezzo(opaco, '#ece8de', 0, 3.033, z + k * 0.1, 0.62, 0.016, 0.009)
    pezzo(veli, '#ffdea4', 0, 3.019, z, 2.4, 3.7, 1, 0, piano, Math.PI / 2)
  }
  for (const lato of [-1, 1]) {
    const ang = (-lato * Math.PI) / 2
    pezzo(opaco, '#203466', lato * 2.28, 1.58, -2, 0.12, 3.2, 14)
    for (let j = 0; j < 3; j++)
      pezzo(luce, [oro, '#f15025', rosso][j], lato * 2.21, 2.54 + j * 0.09, -2, 0.03, 0.067, 14)
    pezzo(ombra, '#000000', lato * 1.35, 0.007, -1.36, 1.12, 18, 1, 0, piano, -Math.PI / 2)
    pezzo(legno, bianco, lato * 1.5, 1.08, 3.746, 0.41, 2.15, 0.036)
    for (let b = 0; b < 6; b++) {
      const z = 2.9 - b * 1.7
      const x = lato * 1.65
      pezzo(ombra, '#000000', lato * 1.3, 0.008, z, 0.89, 3.8, 1, 0, piano, -Math.PI / 2)
      pezzo(legno, bianco, lato * 1.5, 2.24, z, 0.48, 0.054, 1.7)
      for (const q of [-0.68, 0.68]) {
        pezzo(opaco, nero, lato * 1.52, 2.268, z + q, 0.035, 0.018, 0.036)
      }
      pezzo(legno, '#765c54', x, 1.05, z, 0.1, 2.1, 1.7)
      pezzo(opaco, nero, lato * 1.52, 0.1, z, 0.39, 0.2, 1.7)
      pezzo(legno, bianco, lato * 1.5, 1.08, z - 0.84, 0.41, 2.15, 0.036)
      pezzo(legno, bianco, lato * 1.5, 2.12, z, 0.42, 0.18, 1.7)
      targa(
        reali
          ? 'CIAK   /   ' + String(b * 2 + (lato === 1 ? 2 : 1)).padStart(2, '0')
          : (lato < 0
              ? ['AZIONE', 'AVVENTURA', 'THRILLER', 'HORROR', 'WESTERN', 'SPORT']
              : ['COMMEDIA', 'NOVITÀ', 'FANTASCIENZA', 'DRAMMATICO', 'FAMIGLIA', 'CULT'])[b],
        lato * 1.284,
        2.12,
        z,
        1.61,
        0.156,
        ang,
      )
      for (let j = 0; j < 6; j++) {
        const y = 0.23 + j * 0.306
        pezzo(legno, bianco, lato * 1.46, y, z, 0.38, 0.037, 1.68)
        pezzo(opaco, nero, lato * 1.26, y, z, 0.021, 0.036, 1.68)
        pezzo(opaco, oro, lato * 1.247, y + 0.009, z, 0.006, 0.005, 1.68)
        for (let i = 0; i < 10; i++) {
          const q = z + (i - 4.5) * 0.164
          const n = (b * 37 + j * 11 + i * 7 + (lato + 1) * 5) % 24
          // Prima le due file ad altezza d'occhio, partendo dal centro dell'ingresso.
          const fila = [5, 4, 3, 2, 0, 1][j]
          const colonna = [9, 7, 5, 3, 1, 0, 2, 4, 6, 8][i]
          // Riunisci i risultati brevi di fronte alla camera anziché dividerli tra i due lati.
          const posto =
            reali && reali.totale <= 60
              ? b * 120 + (lato === 1 ? 60 : 0) + fila * 10 + colonna
              : b * 120 + fila * 20 + colonna * 2 + (lato === 1 ? 1 : 0)
          if (reali && posto >= reali.totale) continue
          const s = reali?.film?.[posto]?.supporto ?? (reali ? 'VHS' : supporti[n % 3])
          const sagoma = s === 'VHS' ? 0.252 : s === 'DVD' ? 0.233 : 0.211
          const dorso = reali?.film?.[posto]?.cofanetto ? 0.079 : s === 'VHS' ? 0.044 : 0.022
          const angolo = -0.105 - (n % 4) * 0.009
          const a = 1.36 + (n % 5) * 0.006
          const h = y + 0.019 + sagoma / 2
          const fascia = s === 'Blu-ray' ? 0.016 : 0
          pezzo(gusci, colori[s], lato * a, h, q, 0.158, sagoma, dorso, ang, cubo, angolo)
          const geometria = reali ? faccia : locandine[n]
          const istanze = indici.get(geometria) ?? []
          istanze.push(corpi++)
          indici.set(geometria, istanze)
          if (reali) posti.push(posto)
          pezzo(
            reali ? vhs : stampa,
            bianco,
            lato * (a - dorso / 2 - 0.001 + (fascia / 2) * Math.sin(angolo)),
            h + 0.002 - fascia / 2,
            q,
            0.15,
            sagoma - 0.015 - fascia,
            1,
            ang,
            geometria,
            angolo,
          )
          pezzo(etichette.get(s)!, bianco, lato * 1.243, y - 0.004, q, 0.094, 0.018, 1, ang, piano)
          pezzo(ombra, '#000000', lato * a, y + 0.019, q, 0.22, 0.21, 1, 0, piano, -Math.PI / 2)
        }
      }
    }
  }
  const manifesti = stampa.clone()
  for (const z of [-8.4, 4.7]) {
    const fronte = z < 0 ? 1 : -1
    const giro = z < 0 ? 0 : Math.PI
    pezzo(opaco, '#22305c', 0, 1.6, z, 6, 3.2, 0.12)
    for (let i = 0; i < 3; i++)
      pezzo(luce, [oro, '#ee5429', rosso][i], 0, 2.36 + i * 0.1, z + 0.07 * fronte, 5, 0.075, 0.02)
    pezzo(opaco, nero, 0, 2.47, z + 0.1 * fronte, 3.12, 0.73, 0.11)
    targa(z < 0 ? 'CIAK  VIDEO' : 'ARRIVEDERCI', 0, 2.47, z + 0.16 * fronte, 3, 0.62, giro, true)
    pezzo(veli, '#ff1947', 0, 2.5, z + 0.19 * fronte, 5, 2, 1, giro, piano)
    for (const i of [-1, 0, 1]) {
      pezzo(opaco, nero, i * 1.23, 1.26, z + 0.1 * fronte, 0.77, 1.15, 0.07)
      pezzo(
        manifesti,
        bianco,
        i * 1.23,
        1.26,
        z + 0.14 * fronte,
        0.715,
        1.09,
        1,
        giro,
        locandine[8 + fronte * 4 + i],
      )
    }
  }
  pezzo(ombra, '#000000', 0, 0.009, -6.69, 5, 1.9, 1, 0, piano, -Math.PI / 2)
  pezzo(legno, bianco, 0, 0.49, -6.96, 2.8, 0.98, 0.69)
  pezzo(plastica, nero, 0, 1, -6.96, 2.91, 0.083, 0.82)
  pezzo(luce, rosso, 0, 0.86, -6.609, 2.8, 0.046, 0.023)
  targa('NOLEGGIO   •   RESI', 0, 0.54, -6.6, 1.78, 0.31)
  pezzo(plastica, '#323138', -0.76, 1.365, -6.96, 0.79, 0.64, 0.59)
  pezzo(opaco, nero, -0.76, 1.39, -6.65, 0.71, 0.535, 0.06)
  pezzo(new T.MeshBasicMaterial({ map: foto }), bianco, -0.76, 1.39, -6.614, 0.65, 0.48, 1, 0, locandine[11])
  pezzo(luce, '#60ff8e', -0.48, 1.084, -6.65, 0.022, 0.012, 0.02)
  for (let i = 0; i < 6; i++)
    pezzo(plastica, i % 2 ? nero : '#912737', 0.81, 1.065 + i * 0.044, -6.84, 0.274, 0.042, 0.18, i * 0.06)
  for (let i = 0; i < 38; i++) pezzo(opaco, '#492538', -0.76, 1.16 + i * 0.0124, -6.61, 0.65, 0.0025, 0.001)
  for (let i = 0; i < 5; i++) pezzo(plastica, '#c0bdb5', -0.92 + i * 0.067, 1.084, -6.65, 0.044, 0.014, 0.026)
  pezzo(plastica, '#c7c1af', 0.12, 1.125, -6.88, 0.5, 0.16, 0.37)
  pezzo(plastica, '#b3aa99', 0.12, 1.25, -6.96, 0.5, 0.14, 0.21)
  pezzo(luce, '#0c2723', 0.12, 1.25, -6.85, 0.38, 0.09, 0.014)
  targa('L. 5.000', 0.12, 1.25, -6.84, 0.32, 0.07)
  for (let i = 0; i < 9; i++)
    pezzo(plastica, i === 8 ? rosso : nero, -0.08 + i * 0.05, 1.216, -6.78, 0.036, 0.024, 0.08)
  for (const lato of [-1, 1]) {
    const riflesso = new T.PointLight(lato === 1 ? 0x438fff : 0xff522d, 1.6, 3)
    riflesso.position.set(lato * 1.04, 2.55, 1.4)
    scena.add(riflesso)
    for (let b = 0; b < 6; b++) {
      const z = 2.9 - b * 1.7
      pezzo(luce, '#ffe7ba', lato * 1.287, 2.016, z, 0.026, 0.014, 1.65)
      for (let j = 0; j < 6; j++) {
        const y = 0.23 + j * 0.306
        pezzo(luce, lato === 1 ? '#eedcc1' : '#ffd2aa', lato * 1.29, y + 0.294, z, 0.008, 0.004, 1.63)
        pezzo(plastica, '#786355', lato * 1.259, y + 0.028, z, 0.008, 0.009, 1.68)
      }
    }
  }
  const neon = new T.PointLight(0xff2856, 3, 3)
  neon.position.set(0, 2.42, -7.95)
  scena.add(neon)
  // Una chiamata grafica per materiale e forma condivisi, anche con centinaia di VHS.
  for (const [m, gruppi] of lotti)
    for (const [g, oggetti] of gruppi) {
      const mesh = new T.InstancedMesh(g, m, oggetti.length)
      oggetti.forEach(({ matrice, colore }, i) => {
        mesh.setMatrixAt(i, matrice)
        mesh.setColorAt(i, colore)
      })
      if (m === vhs && reali) {
        g.setAttribute(
          'casella',
          new T.InstancedBufferAttribute(
            new Float32Array(
              posti.flatMap((n) => [n % 30, Math.ceil(reali.totale / 30) - 1 - Math.floor(n / 30)]),
            ),
            2,
          ),
        )
        mesh.userData.posti = posti
        copertine.push(mesh)
      }
      if (m === stampa) {
        mesh.name = String(locandine.indexOf(g))
        copertine.push(mesh)
      }
      if (m === gusci) mesh.name = 'gusci'
      if (indici.has(g)) mesh.userData.corpi = indici.get(g)
      mesh.castShadow = m === gusci || m === legno || m === plastica || m === opaco
      mesh.receiveShadow = !m.transparent && !(m instanceof T.MeshBasicMaterial)
      scena.add(mesh)
    }
  return copertine
}
