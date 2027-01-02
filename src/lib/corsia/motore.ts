import { cammina, type Passaggio } from './percorso'
import { suoniNegozio } from './suoni'
import { scaffale } from './scaffale'
import { supporti, type Supporto } from './formati'
import type { FilmCorsia } from './catalogo'
import { atlante } from './atlante'
import { caricaFiniture } from './materiali'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { visione, libera } from './visione'
import * as T from 'three'
import { allestisci } from './scena'

import type * as Pianta from '../negozio97/pianta'
import type { negozio } from '../negozio97/negozio'

type Esperimento = Pianta.Progetto & {
  negozio: typeof negozio
  regolatore: typeof Pianta.regolatore
  cammino: typeof Pianta.cammino
  centro: typeof Pianta.centro
  pixel: number
}

export function avvia(
  canvas: HTMLCanvasElement,
  pronto: () => void,
  scegli: (i: number, s: Supporto) => void,
  errore: () => void,
  film?: FilmCorsia[],
  posa?: number[],
  campione = false,
  passaggio?: Passaggio,
  progetto?: Esperimento,
) {
  const bloccato = () => document.pointerLockElement === canvas
  function liberaMouse() {
    if (bloccato()) document.exitPointerLock()
  }
  let suoni: ReturnType<typeof suoniNegozio> | undefined
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  const scena = new T.Scene()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const pmrem = new T.PMREMGenerator(renderer)
  const stanza = new RoomEnvironment()
  // I tubi si riflettono sulla plastica senza ricalcolare la mappa ad ogni rotazione.
  {
    for (const x of [-1, 1]) {
      const tubo = new T.Mesh(
        new T.BoxGeometry(0.14, 3.8, 0.12),
        new T.MeshBasicMaterial({ color: new T.Color(x === 1 ? 0xa9d9ff : 0xffe6c6).multiplyScalar(5) }),
      )
      tubo.position.set(x * 1.9, 1, 2.1)
      stanza.add(tubo)
    }
  }
  const ambiente = pmrem.fromScene(stanza, 0.03)
  stanza.dispose()
  pmrem.dispose()
  scena.environment = ambiente.texture
  scena.environmentIntensity = 0.28
  let primoPiano: ReturnType<typeof visione> | undefined
  const camera = new T.PerspectiveCamera(67, 1, 0.025, 30)
  const raggi = new T.Raycaster()
  const tasti = new Set<string>()
  let attivo = true,
    frame = 0,
    prima = 0,
    angolo = 0,
    sguardo = 0,
    fermo = false
  let copertine: T.Mesh[] = []
  let modulo: ReturnType<typeof scaffale> | undefined
  let indice = -1
  let sfondo: T.CanvasTexture | undefined
  let negozio97: ReturnType<typeof negozio> | undefined
  const misura = progetto?.regolatore(progetto.profilo)
  let scala = 1
  const finiture = caricaFiniture()
  let raccolta: ReturnType<typeof atlante> | undefined
  const foto = new T.TextureLoader().load(
    '/corsia-vhs.webp',
    async () => {
      await finiture
      if (!attivo) return
      foto.colorSpace = T.SRGBColorSpace
      foto.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      if (film && !progetto)
        raccolta = atlante(
          film,
          renderer.capabilities.maxTextureSize,
          () => {
            if (attivo && !fermo) disegna()
          },
          campione,
        )
      if (progetto) {
        negozio97 = progetto.negozio(scena, progetto, film, foto, renderer.capabilities.maxTextureSize, pianifica)
        copertine = negozio97.bersagli
      } else if (campione) {
        modulo = scaffale(scena, raccolta?.texture ?? foto, film)
        copertine = modulo.custodie
      } else
        copertine = allestisci(
          scena,
          foto,
          raccolta && film ? { texture: raccolta.texture, totale: film.length, film } : undefined,
          passaggio,
        )
      renderer.shadowMap.needsUpdate = true
      disegna()
      pronto()
    },
    undefined,
    () => {
      if (attivo) errore()
    },
  )
  let meteo = 0
  function disegna() {
    if (primoPiano) {
      primoPiano.aggiorna()
      return
    }
    if (modulo) modulo.disponi(camera)
    else camera.rotation.set(sguardo, angolo, 0, 'YXZ')
    suoni?.aggiorna(camera.position.x, camera.position.z, angolo, 0)
    negozio97?.aggiorna(camera)
    const pioggia = scena.getObjectByName('pioggia')
    if (pioggia) {
      pioggia.visible = Math.cos(angolo) < -0.15 || (camera.position.z > 3.6 && Math.cos(angolo) < 0.66)
      if (pioggia.visible && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        pioggia.position.y = -((performance.now() / 320) % 4)
        if (!meteo && !document.hidden)
          meteo = window.setTimeout(() => {
            meteo = 0
            if (attivo && !fermo && (!frame || !tasti.size)) disegna()
          }, 50)
      }
    }
    renderer.render(scena, camera)
  }
  function inizio() {
    if (progetto) {
      camera.position.set(0, 1.51, 5.15)
      angolo = 0
      sguardo = -0.014
    } else if (film && film.length <= 60 && !campione && (passaggio?.totale ?? 1) === 1) {
      const distanza = film.length <= 2 ? 0.46 : film.length <= 5 ? 0.76 : film.length <= 10 ? 1.12 : 1.55
      camera.position.set(-1.35 + distanza, 1.51, film.length % 2 && film.length < 10 ? 2.982 : 2.9)
      angolo = Math.PI / 2
      sguardo = film.length <= 10 ? 0.065 / distanza : -0.18
    } else {
      camera.position.set(0.03, 1.51, 2.52)
      angolo = 0
      sguardo = -0.106
    }
    disegna()
  }
  function dimensioni() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(
      scala * Math.min(window.devicePixelRatio, progetto ? 2 : 1.65, Math.sqrt((progetto?.pixel ?? 3000000) / (w * h))),
    )
    renderer.setSize(w, h, false)
    if (modulo) renderer.shadowMap.needsUpdate = true
    camera.aspect = w / h
    camera.fov = w < h ? 84 : 67
    camera.updateProjectionMatrix()
  }
  function ridimensiona() {
    dimensioni()
    disegna()
  }
  const osserva = new ResizeObserver(ridimensiona)
  osserva.observe(canvas)
  ridimensiona()
  inizio()
  if (posa?.length === 4 && posa.every(Number.isFinite)) {
    const punto = progetto?.cammino(posa[0], posa[1], 0, 0, progetto.zone.length)
    camera.position.set(punto?.x ?? posa[0], 1.51, punto?.z ?? posa[1])
    angolo = posa[2]
    sguardo = posa[3]
  }
  const asse = (a: string, b: string) => Number(tasti.has(a)) - Number(tasti.has(b))
  function passo(ora: number) {
    frame = 0
    if (!tasti.size || fermo || document.hidden) return
    const nuovaScala = misura?.(ora - prima) ?? 1
    if (scala !== nuovaScala) {
      scala = nuovaScala
      dimensioni()
    }
    const dt = Math.min(0.05, (ora - prima) / 1000)
    prima = ora
    angolo += asse('arrowleft', 'arrowright') * dt * 1.6
    const avanti = Math.sign(asse('w', 's') + asse('arrowup', 'arrowdown'))
    const lato = asse('d', 'a')
    const v = (dt * 1.85) / Math.max(1, Math.hypot(avanti, lato))
    const { sin, cos } = Math
    const { x, z } = camera.position
    const indice = passaggio?.indice ?? 0
    const dx = v * (lato * cos(angolo) - avanti * sin(angolo))
    const dz = -v * (avanti * cos(angolo) + lato * sin(angolo))
    const prossimo = progetto
      ? progetto.cammino(x, z, dx, dz, progetto.zone.length)
      : cammina(x, z, dx, dz, indice, passaggio?.totale ?? 1)
    camera.position.set(prossimo.x, 1.51, prossimo.z)
    if (passaggio && prossimo.pagina !== indice) {
      stop()
      passaggio.cambia(prossimo.pagina)
      return
    }
    suoni?.aggiorna(prossimo.x, prossimo.z, angolo, Math.hypot(prossimo.x - x, prossimo.z - z))
    disegna()
    frame = requestAnimationFrame(passo)
  }
  function premi(t: string) {
    if (
      campione ||
      fermo ||
      !['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(t)
    )
      return
    tasti.add(t)
    if (!frame) {
      prima = performance.now()
      frame = requestAnimationFrame(passo)
    }
  }
  function stop() {
    tasti.clear()
  }
  function giu(e: KeyboardEvent) {
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
    if (e.ctrlKey || e.altKey || e.metaKey || fermo) return
    const k = e.key.toLowerCase()
    if (bloccato() && k === 'home') {
      e.preventDefault()
      stop()
      if (!e.repeat) inizio()
      return
    }
    if (bloccato() && k === 'e') {
      if (!e.repeat) punta(0, 0)
      return
    }
    premi(k)
    if (tasti.has(k)) e.preventDefault()
  }
  function su(e: KeyboardEvent) {
    tasti.delete(e.key.toLowerCase())
  }
  let tocco: { x: number; y: number; id: number; mosso: boolean } | null = null
  canvas.onpointerdown = (e) => {
    if (fermo || tocco) return
    if (bloccato()) {
      if (e.button === 0) punta(0, 0)
      return
    }
    canvas.setPointerCapture(e.pointerId)
    tocco = { x: e.clientX, y: e.clientY, id: e.pointerId, mosso: false }
  }
  let vista = 0
  function guarda(e: MouseEvent) {
    if (!bloccato() || fermo) return
    angolo -= e.movementX * 0.0025
    sguardo = T.MathUtils.clamp(sguardo - e.movementY * 0.0025, -1.25, 1.25)
    pianifica()
  }
  function pianifica() {
    if (!vista && attivo && !fermo)
      vista = requestAnimationFrame(() => {
        vista = 0
        if (attivo && !fermo && (!frame || !tasti.size)) disegna()
      })
  }
  function puntatore() {
    tocco = null
    stop()
    if (fermo) liberaMouse()
  }
  document.addEventListener('mousemove', guarda)
  document.addEventListener('pointerlockchange', puntatore)
  canvas.onpointermove = (e) => {
    if (!tocco || tocco.id !== e.pointerId) return
    const dx = e.clientX - tocco.x,
      dy = e.clientY - tocco.y
    if (!tocco.mosso && Math.hypot(dx, dy) < 4) return
    tocco = { x: e.clientX, y: e.clientY, id: e.pointerId, mosso: true }
    angolo += dx * 0.004
    sguardo = T.MathUtils.clamp(sguardo + dy * 0.004, -1.25, 1.25)
    if (progetto) pianifica()
    else disegna()
  }
  canvas.onpointercancel = () => {
    tocco = null
  }
  canvas.onpointerup = (e) => {
    if (!tocco || tocco.id !== e.pointerId) return
    const clic = !tocco.mosso
    tocco = null
    if (!clic) return
    const r = canvas.getBoundingClientRect()
    punta(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)
  }
  function punta(x: number, y: number) {
    if (fermo) return
    if (bloccato()) camera.rotation.set(sguardo, angolo, 0, 'YXZ')
    camera.updateMatrixWorld()
    raggi.setFromCamera(new T.Vector2(x, y), camera)
    // Anche il bordo di plastica e il dorso appartengono alla custodia.
    const gusci = scena.getObjectByName('gusci')
    const colpo = raggi.intersectObjects(gusci ? [...copertine, gusci] : copertine, false)[0]
    if (colpo && colpo.object === gusci && colpo.instanceId !== undefined) {
      for (const faccia of copertine) {
        const i = faccia.userData.corpi.indexOf(colpo.instanceId)
        if (i < 0) continue
        prendi(faccia.userData.posti?.[i] ?? Number(faccia.name), { ...colpo, object: faccia, instanceId: i })
        return
      }
      return
    }
    if (colpo)
      prendi(colpo.object.userData.posti?.[colpo.instanceId ?? 0] ?? Number(colpo.object.name), colpo)
  }
  let origine: T.Vector3 | undefined
  function prendi(n: number, colpo?: T.Intersection) {
    if (fermo || !copertine.length || (modulo && !copertine[n])) return
    fermo = true
    stop()
    liberaMouse()
    suoni?.prendi()
    indice = n
    const s = film?.[n].supporto ?? supporti[n % 3]
    origine = undefined
    let ripristina: (() => void) | undefined
    if (negozio97) {
      if (colpo) origine = colpo.point.clone().project(camera)
    } else if (modulo) {
      const corpo = copertine[n].parent!
      origine = copertine[n].getWorldPosition(new T.Vector3()).project(camera)
      corpo.visible = false
      ripristina = () => {
        corpo.visible = true
      }
    } else {
      const faccia = colpo?.object ?? copertine[0]
      if (faccia instanceof T.InstancedMesh) {
        const i = colpo?.instanceId ?? faccia.userData.posti?.indexOf(n)
        if (i !== undefined && i >= 0) {
          // Togliamo solo le due istanze selezionate dalla fotografia dello sfondo.
          const corpo = scena.getObjectByName('gusci') as T.InstancedMesh
          const j = faccia.userData.corpi[i]
          const a = new T.Matrix4(),
            b = new T.Matrix4()
          faccia.getMatrixAt(i, a)
          corpo.getMatrixAt(j, b)
          const centro = new T.Vector3().setFromMatrixPosition(a).project(camera)
          if (Math.abs(centro.x) <= 1 && Math.abs(centro.y) <= 1 && Math.abs(centro.z) <= 1) origine = centro
          const mostra = (f: T.Matrix4, g: T.Matrix4) => {
            faccia.setMatrixAt(i, f)
            corpo.setMatrixAt(j, g)
            faccia.instanceMatrix.needsUpdate = corpo.instanceMatrix.needsUpdate = true
          }
          const vuota = new T.Matrix4().makeScale(0, 0, 0)
          mostra(vuota, vuota)
          ripristina = () => mostra(a, b)
        }
      }
    }
    renderer.shadowMap.needsUpdate = true
    renderer.render(scena, camera)
    const fondo = document.createElement('canvas')
    fondo.width = 480
    fondo.height = Math.round(480 / camera.aspect)
    const c = fondo.getContext('2d')!
    c.filter = 'blur(5px) brightness(50%)'
    c.drawImage(canvas, -12, -12, 504, fondo.height + 24)
    sfondo = new T.CanvasTexture(fondo)
    sfondo.colorSpace = T.SRGBColorSpace
    ripristina?.()
    renderer.shadowMap.needsUpdate = true
    renderer.shadowMap.autoUpdate = true
    const box = film?.[n].cofanetto
    const disco = box?.dischi[box.selezione]
    cambia(disco?.supporto ?? s, disco)
    scegli(n, disco?.supporto ?? s)
  }
  function cambia(s: Supporto, disco?: FilmCorsia) {
    if (indice < 0 || !attivo || !sfondo) return
    primoPiano?.fine()
    const locale = negozio97?.selezione(indice)
    primoPiano = visione(
      renderer,
      ambiente.texture,
      locale?.texture ?? raccolta?.texture ?? foto,
      locale?.n ?? indice,
      disco ?? film?.[indice],
      {
        s,
        sfondo,
        origine,
        raccolta: film?.[indice],
      },
    )
  }
  const perso = (e: Event) => {
    e.preventDefault()
    stop()
    // Interrompi anche il passaggio automatico al lettore e i suoni della VHS.
    attivo = false
    fermo = true
    cancelAnimationFrame(frame)
    primoPiano?.fine()
    primoPiano = undefined
    liberaMouse()
    errore()
  }
  canvas.addEventListener('webglcontextlost', perso)
  window.addEventListener('keydown', giu)
  window.addEventListener('keyup', su)
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', stop)
  return {
    ambiente(on: boolean) {
      suoni?.chiudi()
      suoni = on ? suoniNegozio() : undefined
      suoni?.aggiorna(camera.position.x, camera.position.z, angolo, 0)
    },
    premi,
    lascia: (t: string) => tasti.delete(t),
    inizio,
    reparto(i: number) {
      if (!progetto || fermo) return
      stop()
      camera.position.set(0, 1.51, progetto.centro(i) + (i === progetto.zone.length ? 1.92 : 1.19))
      angolo = i === progetto.zone.length ? 0 : Math.PI / 3
      sguardo = -0.09
      disegna()
    },
    gira: (v: number) => primoPiano?.gira(v),
    prendi,
    cambia,
    posizione: () => [camera.position.x, camera.position.z, angolo, sguardo],
    estraiVolume: () => primoPiano?.estraiVolume(),
    banco: (mostra: () => void) => primoPiano?.banco(mostra),
    inserimento: (n: number) => primoPiano?.inserimento(n),
    entra: (sedile: number, fine?: () => void) => primoPiano?.entra(sedile, fine),
    play: (fine?: () => void, suono = true) => primoPiano?.play(fine, suono),
    riprendi: () => {
      primoPiano?.fine()
      primoPiano = undefined
      indice = -1
      sfondo?.dispose()
      sfondo = undefined
      renderer.shadowMap.autoUpdate = false
      disegna()
      fermo = false
    },
    chiudi() {
      attivo = false
      // Il catalogo può ricreare il motore senza sostituire la tela che ha il puntatore.
      if (!canvas.isConnected) liberaMouse()
      suoni?.chiudi()
      clearTimeout(meteo)
      cancelAnimationFrame(vista)
      document.removeEventListener('mousemove', guarda)
      document.removeEventListener('pointerlockchange', puntatore)
      osserva.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', giu)
      window.removeEventListener('keyup', su)
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
      canvas.removeEventListener('webglcontextlost', perso)
      canvas.onpointerdown = canvas.onpointerup = canvas.onpointermove = canvas.onpointercancel = null
      primoPiano?.fine()
      sfondo?.dispose()
      negozio97?.chiudi()
      raccolta?.chiudi()
      libera(scena)
      ambiente.dispose()
      foto.dispose()
      renderer.dispose()
    },
  }
}
