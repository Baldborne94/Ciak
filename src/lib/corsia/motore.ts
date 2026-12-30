import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { visione, libera } from './visione'
import * as T from 'three'
import { allestisci } from './scena'

export function avvia(canvas: HTMLCanvasElement, pronto: () => void, scegli: (i: number) => void, errore: () => void) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  const scena = new T.Scene()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const pmrem = new T.PMREMGenerator(renderer)
  const stanza = new RoomEnvironment()
  const ambiente = pmrem.fromScene(stanza, 0.03)
  stanza.dispose()
  pmrem.dispose()
  scena.environment = ambiente.texture
  scena.environmentIntensity = 0.19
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
  let copertine: T.InstancedMesh[] = []
  const foto = new T.TextureLoader().load(
    '/corsia-vhs.png',
    () => {
      if (!attivo) return
      foto.colorSpace = T.SRGBColorSpace
      foto.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      copertine = allestisci(scena, foto)
      renderer.shadowMap.needsUpdate = true
      disegna()
      pronto()
    },
    undefined,
    () => {
      if (attivo) errore()
    },
  )
  function disegna() {
    if (primoPiano) {
      primoPiano.aggiorna()
      return
    }
    camera.rotation.set(sguardo, angolo, 0, 'YXZ')
    renderer.render(scena, camera)
  }
  function inizio() {
    camera.position.set(0.03, 1.51, 2.52)
    angolo = 0
    sguardo = -0.106
    disegna()
  }
  function ridimensiona() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65, Math.sqrt(3000000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w < h ? 84 : 67
    camera.updateProjectionMatrix()
    disegna()
  }
  const osserva = new ResizeObserver(ridimensiona)
  osserva.observe(canvas)
  ridimensiona()
  inizio()
  const asse = (a: string, b: string) => Number(tasti.has(a)) - Number(tasti.has(b))
  function passo(ora: number) {
    frame = 0
    if (!tasti.size || fermo || document.hidden) return
    const dt = Math.min(0.05, (ora - prima) / 1000)
    prima = ora
    angolo += asse('arrowleft', 'arrowright') * dt * 1.6
    const avanti = Math.sign(asse('w', 's') + asse('arrowup', 'arrowdown'))
    const lato = asse('d', 'a')
    const v = (dt * 1.85) / Math.max(1, Math.hypot(avanti, lato))
    const { sin, cos } = Math
    camera.position.x = T.MathUtils.clamp(
      camera.position.x + v * (lato * cos(angolo) - avanti * sin(angolo)),
      -0.92,
      0.92,
    )
    camera.position.z = T.MathUtils.clamp(
      camera.position.z - v * (avanti * cos(angolo) + lato * sin(angolo)),
      -6.14,
      4.2,
    )
    disegna()
    frame = requestAnimationFrame(passo)
  }
  function premi(t: string) {
    if (fermo || !['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(t)) return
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
    if (e.ctrlKey || e.altKey || e.metaKey || fermo) return
    const k = e.key.toLowerCase()
    premi(k)
    if (tasti.has(k)) e.preventDefault()
  }
  function su(e: KeyboardEvent) {
    tasti.delete(e.key.toLowerCase())
  }
  let tocco: { x: number; y: number; id: number; mosso: boolean } | null = null
  canvas.onpointerdown = (e) => {
    if (fermo || tocco) return
    canvas.setPointerCapture(e.pointerId)
    tocco = { x: e.clientX, y: e.clientY, id: e.pointerId, mosso: false }
  }
  canvas.onpointermove = (e) => {
    if (!tocco || tocco.id !== e.pointerId) return
    const dx = e.clientX - tocco.x,
      dy = e.clientY - tocco.y
    if (!tocco.mosso && Math.hypot(dx, dy) < 4) return
    tocco = { x: e.clientX, y: e.clientY, id: e.pointerId, mosso: true }
    angolo += dx * 0.004
    sguardo = T.MathUtils.clamp(sguardo + dy * 0.004, -1.25, 1.25)
    disegna()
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
    raggi.setFromCamera(
      new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
      camera,
    )
    const colpo = raggi.intersectObjects(copertine, false)[0]
    if (colpo) {
      fermo = true
      stop()
      renderer.shadowMap.autoUpdate = true
      primoPiano = visione(renderer, ambiente.texture, foto, Number(colpo.object.name))
      scegli(Number(colpo.object.name))
    }
  }
  const perso = (e: Event) => {
    e.preventDefault()
    stop()
    errore()
  }
  canvas.addEventListener('webglcontextlost', perso)
  window.addEventListener('keydown', giu)
  window.addEventListener('keyup', su)
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', stop)
  return {
    premi,
    lascia: (t: string) => tasti.delete(t),
    inizio,
    gira: (v: number) => primoPiano?.gira(v),
    play: () => primoPiano?.play(),
    riprendi: () => {
      primoPiano?.fine()
      primoPiano = undefined
      renderer.shadowMap.autoUpdate = false
      disegna()
      fermo = false
    },
    chiudi() {
      attivo = false
      osserva.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', giu)
      window.removeEventListener('keyup', su)
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
      canvas.removeEventListener('webglcontextlost', perso)
      canvas.onpointerdown = canvas.onpointerup = canvas.onpointermove = canvas.onpointercancel = null
      primoPiano?.fine()
      libera(scena)
      ambiente.dispose()
      foto.dispose()
      renderer.dispose()
    },
  }
}
