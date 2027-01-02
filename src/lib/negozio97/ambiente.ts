import * as T from 'three'
import { alone, insegna, superficie, tela } from '../corsia/materiali'
import { centro, passo, colori, type Progetto } from './pianta'

export function arredo(g: T.Object3D) {
  const cubo = new T.BoxGeometry()
  const piano = new T.PlaneGeometry()
  function blocco(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const o = new T.Mesh(cubo, m)
    o.scale.set(w, h, d)
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  function quadro(map: T.Texture, x: number, y: number, z: number, w: number, h: number, angolo = 0) {
    const o = new T.Mesh(piano, new T.MeshBasicMaterial({ map }))
    o.scale.set(w, h, 1)
    o.position.set(x, y, z)
    o.rotation.y = angolo
    g.add(o)
    return o
  }
  return { blocco, quadro }
}
const tinta = (color: string) => new T.MeshStandardMaterial({ color })
export function ambiente(scena: T.Scene, { zone, profilo }: Progetto) {
  const porta = centro(zone.length) - 0.9
  const fondo = porta - 3.6
  const lunghezza = 6 - fondo
  const { blocco, quadro } = arredo(scena)
  scena.background = new T.Color('#100e21')
  scena.fog = new T.Fog('#241833', 2.8, passo * ({ Prestazioni: 2, Bilanciato: 3, Ultra: 4 }[profilo] + 0.45))
  scena.environmentIntensity = 0.22
  const luce = new T.HemisphereLight('#fff2ed', '#de8b76', 1.18)
  const lampada = new T.PointLight('#ffe9cb', 6, 5)
  const rimbalzo = new T.PointLight('#ff9a67', 1.6, 4)
  scena.add(luce, lampada, rimbalzo)
  const tappeto = superficie('moquette'),
    controsoffitto = superficie('soffitto')
  tappeto.repeat.set(3, lunghezza / 1.6)
  controsoffitto.repeat.set(6, lunghezza / 0.63)
  const pavimento = new T.MeshStandardMaterial({
    map: tappeto,
    roughness: 1,
    bumpMap: tappeto,
    bumpScale: 0.006,
  })
  const muro = tinta('#412d44'),
    acciaio = tinta('#26212e'),
    rosso = tinta('#942134')
  const legno = new T.MeshStandardMaterial({ map: superficie('legno'), roughness: 0.48 })
  blocco(pavimento, 0, -0.05, 6 - lunghezza / 2, 4.4, 0.1, lunghezza)
  blocco(new T.MeshStandardMaterial({ map: controsoffitto }), 0, 3.06, 6 - lunghezza / 2, 4.4, 0.1, lunghezza)
  for (const lato of [-1, 1]) {
    blocco(legno, lato * 1.62, 1.08, 3.24, 0.54, 2.16, 0.045)
    quadro(insegna(lato < 0 ? 'FILM' : 'VIDEO', '#170f1c', '#ff7759'), lato * 1.62, 1.66, 3.27, 0.49, 0.18)
    blocco(muro, lato * 2.15, 1.5, 6 - lunghezza / 2, 0.12, 3, lunghezza)
    blocco(rosso, lato * 1.43, 1.5, porta, 1.4, 3, 0.18)
    blocco(legno, lato * 0.78, 1.17, porta, 0.09, 2.34, 0.26)
    for (let i = 0; i < 3; i++) {
      const z = porta - 0.75 - i * 0.88
      blocco(rosso, lato * 1.32, 0.39, z, 0.84, 0.42, 0.67)
      blocco(rosso, lato * 1.32, 0.74, z + 0.32, 0.84, 0.98, 0.17)
    }
  }
  blocco(muro, 0, 2.69, porta, 1.6, 0.7, 0.2)
  const sala = quadro(insegna('SALA  1', '#220918', '#ff2857', true), 0, 2.62, porta + 0.12, 1.42, 0.32)
  // L'insegna luminosa rimane un punto di riferimento anche oltre gli scaffali caricati.
  sala.material.fog = false
  blocco(acciaio, 0, 1.5, fondo, 4.4, 3, 0.12)
  const schermo = quadro(insegna('CIAK VIDEO', '#8e8da4', '#311d37'), 0, 1.69, fondo + 0.08, 3.64, 1.56)
  schermo.material.fog = false
  for (const lato of [-1, 1]) {
    const guida = new T.MeshBasicMaterial({ color: '#ffa95a' })
    blocco(guida, lato * 0.69, 0.013, porta - 1.6, 0.018, 0.012, 3.2)
    for (let i = 0; i < 5; i++) {
      blocco(legno, lato * (0.96 + i * 0.24), 1.5, porta + 0.1, 0.028, 2.95, 0.05)
    }
    for (let i = 0; i < 3; i++) {
      const z = porta - 0.75 - i * 0.88
      blocco(acciaio, lato * 0.91, 0.59, z, 0.092, 0.16, 0.63)
      blocco(acciaio, lato * 1.71, 0.59, z, 0.092, 0.16, 0.63)
    }
  }
  const proiettore = new T.PointLight('#bcdcff', 2.8, 3.6)
  proiettore.position.set(0, 1.9, fondo + 0.68)
  scena.add(proiettore)
  // Vetrina su strada, con luci fuori fuoco dietro il vetro.
  const notte = tela(1024, 640, (c) => {
    const cielo = c.createLinearGradient(0, 0, 0, 640)
    cielo.addColorStop(0, '#090f26')
    cielo.addColorStop(0.64, '#29425f')
    cielo.addColorStop(1, '#0c1826')
    c.fillStyle = cielo
    c.fillRect(0, 0, 1024, 640)
    for (let i = 0; i < 90; i++) {
      const x = (i * 173) % 1024,
        y = 145 + ((i * 97) % 245)
      const grad = c.createRadialGradient(x, y, 0, x, y, 18)
      grad.addColorStop(0, ['#f99e72', '#87d9ff', '#ff587d'][i % 3])
      grad.addColorStop(1, '#719aca00')
      c.fillStyle = grad
      c.fillRect(x - 18, y - 18, 36, 36)
    }
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = '#badfff36'
      c.fillRect((i * 137) % 1024, (i * 193) % 640, 1, 1 + (i % 9))
    }
  })
  quadro(notte, 0, 1.5, 6, 4.32, 3, Math.PI)
  for (const x of [-0.7, 0.7]) blocco(acciaio, x, 1.5, 5.97, 0.055, 3, 0.04)
  for (const y of [0.12, 2.42]) blocco(acciaio, 0, y, 5.94, 4.3, 0.09, 0.05)
  blocco(legno, 0.45, 1.19, 5.89, 0.04, 0.48, 0.06)
  quadro(insegna('APERTO', '#13172c', '#ff0055', true), 0, 1.92, 5.91, 0.92, 0.23, Math.PI)
  const vetro = new T.MeshPhysicalMaterial({
    color: '#86c8ff',
    roughness: 0.08,
    transparent: true,
    opacity: 0.14,
  })
  blocco(vetro, 0, 1.5, 5.96, 4.28, 3, 0.012)
  blocco(legno, 1.65, 0.48, 4.45, 0.83, 0.96, 1.94)
  blocco(acciaio, 1.62, 0.99, 4.45, 0.94, 0.06, 2)
  blocco(acciaio, 1.63, 1.28, 4.12, 0.47, 0.5, 0.61)
  quadro(insegna('PLAY  ►', '#172134', '#9eeedc'), 1.389, 1.31, 4.12, 0.49, 0.35, -Math.PI / 2)
  quadro(insegna('RESI', '#721631', '#ffe3bd'), 1.22, 0.72, 4.54, 0.8, 0.2, -Math.PI / 2)
  quadro(insegna('CIAK VIDEO', '#180c1e', '#ff1751', true), -2.065, 1.9, 4.66, 2, 0.48, Math.PI / 2)
  const finestra = new T.PointLight('#65cfff', 5, 4)
  finestra.position.set(0, 2.25, 5.44)
  scena.add(finestra)
  const pulviscolo = new T.BufferGeometry()
  const punti = Array.from({ length: profilo === 'Ultra' ? 480 : 120 }, (_, i) => [
    Math.sin(i * 31),
    0.4 + ((i * 137) % 247) / 100,
    Math.sin(i * 83) * 2.5,
  ])
  pulviscolo.setAttribute('position', new T.Float32BufferAttribute(punti.flat(), 3))
  const polvere = new T.Points(
    pulviscolo,
    new T.PointsMaterial({
      color: '#ffe2ae',
      transparent: true,
      opacity: 0.29,
      size: 0.006,
      depthWrite: false,
    }),
  )
  if (profilo !== 'Prestazioni') scena.add(polvere)
  else {
    pulviscolo.dispose()
    polvere.material.dispose()
  }
  return (z: number, t: number) => {
    lampada.position.set(0.13, 2.63, z - 0.54)
    rimbalzo.position.set(-0.42, 0.61, z - 0.72)
    const i = Math.min(zone.length - 1, Math.max(0, Math.round((2 - z) / passo)))
    rimbalzo.color.set(colori[zone[i].nome])
    polvere.position.z = centro(i)
    lampada.intensity = 2.2 + Math.min(1, t * 2) * 4.7 + Math.sin(z * 2.49) * 0.65
  }
}

export function ripiani(g: T.Scene, nome: keyof typeof colori, quanti: number) {
  const { blocco, quadro } = arredo(g)
  const miele = new T.MeshStandardMaterial({ map: superficie('legno'), color: '#dbb28e', roughness: 0.52 })
  const nero = tinta('#231c29'),
    bordo = tinta(colori[nome])
  const insegnaReparto = insegna(nome.toUpperCase(), colori[nome], '#fff4cd')
  const ombra = tela(16, 128, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 128)
    grad.addColorStop(0, '#100615f5')
    grad.addColorStop(0.32, '#16091314')
    grad.addColorStop(0.82, '#16091300')
    grad.addColorStop(1, '#090412ca')
    c.fillStyle = grad
    c.fillRect(0, 0, 16, 128)
  })
  const neon = new T.MeshBasicMaterial({ color: '#fff6dc' })
  const riflesso = new T.MeshBasicMaterial({
    map: alone(),
    color: '#ffd59b',
    transparent: true,
    opacity: 0.37,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const s of [-1, 1]) {
    blocco(nero, s * 1.84, 1.09, 0, 0.12, 2.18, passo)
    blocco(miele, s * 1.62, 1.08, -1.23, 0.54, 2.16, 0.055)
    blocco(bordo, s * 1.6, 2.11, 0, 0.48, 0.26, passo)
    quadro(insegnaReparto, s * 1.352, 2.11, 0, 1.89, 0.25, (-s * Math.PI) / 2)
    // I reparti piccoli hanno un mobile per le scorte sotto le copie esposte.
    const primo = 5 - Math.ceil(quanti / 24)
    const altezza = 0.32 + 0.32 * primo
    for (const z of [-0.9, -0.3, 0.3, 0.9]) {
      blocco(miele, s * 1.59, altezza / 2, z, 0.36, altezza - 0.04, 0.593)
      blocco(nero, s * 1.398, altezza - 0.09, z, 0.03, 0.024, 0.18)
    }
    if (primo >= 2) {
      quadro(
        insegna('CIAK   /   VIDEO', '#241522', '#ffd7a3'),
        s * 1.405,
        altezza * 0.57,
        0,
        1.05,
        0.21,
        (-s * Math.PI) / 2,
      )
      blocco(bordo, s * 1.4, altezza * 0.25, 0, 0.02, 0.025, passo)
    }
    for (let j = primo; j < 6; j++) {
      const y = 0.32 + 0.32 * j
      blocco(miele, s * 1.61, y, 0, 0.52, 0.042, passo)
      blocco(nero, s * 1.35, y + 0.014, 0, 0.018, 0.036, passo)
      if (j === 5) continue
      const o = quadro(ombra, s * 1.42, y + 0.16, 0, passo, 0.32, (-s * Math.PI) / 2)
      o.material.transparent = true
      o.material.depthWrite = false
    }
    blocco(nero, s * 0.63, 2.96, 0, 0.29, 0.08, 2.14)
    for (const x of [-0.067, 0.067]) blocco(neon, s * 0.63 + x, 2.895, 0, 0.044, 0.055, 2.03)
    const luce = blocco(riflesso, s * 0.63, 2.84, 0, 0.89, 0.006, 2.48)
    luce.rotation.y = 0.005 * s
  }
  quadro(insegnaReparto, 0, 2.49, 0, 1.57, 0.29)
  quadro(insegnaReparto, 0, 2.49, -0.02, 1.57, 0.29, Math.PI)
  for (const x of [-0.63, 0.63]) blocco(nero, x, 2.815, 0, 0.009, 0.38, 0.009)

  const usura = blocco(riflesso, 0, 0.004, 0, 2.44, 0.004, passo)
  usura.material = riflesso.clone()
  usura.material.opacity = 0.13
  return neon
}
