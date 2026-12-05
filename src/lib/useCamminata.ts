import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { ammorbidisci, davantiA, guarda, muovi, posaIniziale, trasformazioneSala, type Comandi, type Modulo, type Pianta, type Posa } from './negozio'
import { posaDiViaggio } from './salaCinema'
import { orologioViaggio } from './orologioViaggio'
import { ATTRIBUTO_ARREDO, arredoInVista, leggiArredo3D, moduliInVista } from './moduliInVista'
import { leggiSensibilita, movimentoCredibile, ricorda, SENSIBILITA_BASE } from './sguardoMouse'

// Dove portarsi: «Vai al reparto» ci mette lì subito; il disco invece porta
// camminando (`da`, in `ms` millisecondi): da dove si è (`'qui'`) verso la
// porta della sala, poi dalla porta al posto. `posa` può dipendere da dove si
// è. `n` cambia a ogni richiesta, anche per lo stesso posto.
export interface Destinazione {
  posa: Posa | ((qui: Posa) => Posa)
  n: number
  da?: Posa | 'qui'
  ms?: number
}

// Camminare nel negozio: i tasti, il mouse, la rotella, i pulsanti a schermo.
// La posa (dove si sta, dove si guarda) vive in una ref e si scrive
// direttamente nello stile della sala a ogni fotogramma: passare da React a
// ogni passo vorrebbe dire riconfrontare centinaia di custodie sessanta volte
// al secondo.
//
// Lo sguardo segue il mouse come in un videogioco: un clic nella sala
// «cattura» il puntatore (Pointer Lock), che sparisce e gira la visuale; Esc
// lo libera. Senza puntatore non si può cliccare una custodia, quindi al
// centro c'è un mirino: la custodia che ha davanti è quella «mirata», e il
// clic prende quella. Dove il puntatore non si può catturare (tablet, o il
// browser che rifiuta) resta il trascinamento.

// Tasto → comando. Le frecce camminano e girano, WASD cammina e va di lato.
const TASTI: Record<string, Partial<Comandi>> = {
  KeyW: { avanti: 1 },
  ArrowUp: { avanti: 1 },
  KeyS: { avanti: -1 },
  ArrowDown: { avanti: -1 },
  KeyA: { lato: -1 },
  KeyD: { lato: 1 },
  ArrowLeft: { gira: -1 },
  KeyQ: { gira: -1 },
  ArrowRight: { gira: 1 },
  KeyE: { gira: 1 },
}

const FERMO: Comandi = { avanti: 0, lato: 0, gira: 0 }
const fermo = (c: Comandi) => c.avanti === 0 && c.lato === 0 && c.gira === 0
// I tasti e la levetta insieme: chi ha tutti e due li somma.
const somma = (a: Comandi, b: Comandi): Comandi => ({ avanti: a.avanti + b.avanti, lato: a.lato + b.lato, gira: a.gira + b.gira, corsa: a.corsa || b.corsa })

function comandiDa(premuti: Set<string>): Comandi {
  const c: Comandi = { avanti: 0, lato: 0, gira: 0, corsa: premuti.has('ShiftLeft') || premuti.has('ShiftRight') }
  for (const t of premuti) {
    const d = TASTI[t]
    if (!d) continue
    c.avanti += d.avanti ?? 0
    c.lato += d.lato ?? 0
    c.gira += d.gira ?? 0
  }
  return c
}


export function useCamminata({
  pianta,
  ingresso,
  destinazione,
  inPausa,
}: {
  pianta: Pianta
  // Cambia quando si cambia reparto: si torna all'ingresso.
  ingresso: string
  // «Vai al reparto», o il disco che porta in sala (vedi Destinazione).
  destinazione: Destinazione | null
  // Con una custodia in mano la sala non risponde.
  inPausa: boolean
}) {
  const contenitore = useRef<HTMLDivElement>(null)
  const sala = useRef<HTMLDivElement>(null)
  const posa = useRef<Posa>(posaIniziale(pianta))
  const premuti = useRef(new Set<string>())
  // I comandi come si stanno eseguendo: inseguono i tasti con un po' d'inerzia.
  const andatura = useRef<Comandi>(FERMO)
  // La levetta per il dito (vedi levetta.ts): comandi già graduati.
  const levetta = useRef<Comandi>(FERMO)
  const ciclo = useRef<number | null>(null)
  const ultimoTic = useRef(0)
  const inPausaRef = useRef(inPausa)
  inPausaRef.current = inPausa
  const piantaRef = useRef(pianta)
  piantaRef.current = pianta
  const [prospettiva, setProspettiva] = useState(() => Math.round((typeof window === 'undefined' ? 700 : window.innerHeight) * 0.85))
  const prospettivaRef = useRef(prospettiva)
  prospettivaRef.current = prospettiva

  // Il puntatore catturato, e la custodia davanti al mirino.
  const [bloccato, setBloccato] = useState(false)
  const bloccatoRef = useRef(false)
  const [mirata, setMirata] = useState<string | null>(null)
  const mirataEl = useRef<HTMLElement | null>(null)
  const miraDaRifare = useRef(false)

  const disegna = useCallback(() => {
    if (!sala.current) return
    sala.current.style.transform = trasformazioneSala(posa.current, prospettivaRef.current)
    // I moduli che da qui non si vedono diventano trasparenti (vedi
    // moduliInVista): il browser non li disegna e libera la loro memoria
    // grafica, ma restano pulsanti veri, raggiungibili con Tab. Si scrive solo
    // dove cambia: a ogni fotogramma, così girandosi niente compare in ritardo.
    const visti = moduliInVista(posa.current, piantaRef.current)
    for (const el of sala.current.querySelectorAll<HTMLElement>('[data-modulo]')) {
      const opacita = visti.has(el.dataset.modulo ?? '') ? '' : '0'
      if (el.style.opacity !== opacita) el.style.opacity = opacita
    }
    // Lo stesso per gli arredi: espositori, quadri, cartelli, la sala cinema.
    for (const el of sala.current.querySelectorAll<HTMLElement>(`[${ATTRIBUTO_ARREDO}]`)) {
      const a = leggiArredo3D(el.getAttribute(ATTRIBUTO_ARREDO))
      const opacita = !a || arredoInVista(posa.current, a) ? '' : '0'
      if (el.style.opacity !== opacita) el.style.opacity = opacita
    }
  }, [])
  // Una pianta nuova (un altro reparto, un'altra scheda) ha moduli nuovi.
  useEffect(() => {
    disegna()
  }, [pianta, disegna])

  // Quale custodia c'è al centro dello schermo. Si chiede al browser, che sa
  // già cosa copre cosa: rifare i conti a mano vorrebbe dire riscrivere la
  // prospettiva. Costa un'interrogazione, quindi al più una per fotogramma.
  const mira = useCallback(() => {
    const el = contenitore.current
    let trovata: HTMLElement | null = null
    if (el && bloccatoRef.current && !inPausaRef.current) {
      const r = el.getBoundingClientRect()
      const sotto = document.elementFromPoint?.(r.left + r.width / 2, r.top + r.height / 2)
      trovata = sotto?.closest<HTMLElement>('[data-custodia]') ?? null
      if (trovata && !el.contains(trovata)) trovata = null
    }
    if (trovata === mirataEl.current) return
    mirataEl.current?.removeAttribute('data-mirata')
    trovata?.setAttribute('data-mirata', '')
    mirataEl.current = trovata
    setMirata(trovata?.getAttribute('title') ?? null)
  }, [])

  // Un fotogramma: i comandi inseguono i tasti, la posa i comandi. Il ciclo
  // si ferma da solo quando non c'è più niente che si muove.
  const sveglia = useCallback(() => {
    const tic = (ora: number) => {
      const dt = Math.max(0, (ora - ultimoTic.current) / 1000)
      ultimoTic.current = ora
      const bersaglio = inPausaRef.current ? FERMO : somma(comandiDa(premuti.current), levetta.current)
      andatura.current = ammorbidisci(andatura.current, bersaglio, dt)
      const inMoto = !fermo(andatura.current)
      if (inMoto) {
        posa.current = muovi(posa.current, andatura.current, dt, piantaRef.current)
        disegna()
      }
      if (inMoto || miraDaRifare.current) {
        miraDaRifare.current = false
        mira()
      }
      ciclo.current = inMoto || !fermo(bersaglio) ? requestAnimationFrame(tic) : null
    }
    if (ciclo.current !== null) return
    ultimoTic.current = performance.now()
    ciclo.current = requestAnimationFrame(tic)
  }, [disegna, mira])

  const rifaiMira = useCallback(() => {
    miraDaRifare.current = true
    sveglia()
  }, [sveglia])

  // Un campo visivo verticale di circa 60°, qualunque sia lo schermo.
  useEffect(() => {
    const el = contenitore.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const oss = new ResizeObserver(() => setProspettiva(Math.round(Math.max(300, el.clientHeight) * 0.85)))
    oss.observe(el)
    return () => oss.disconnect()
  }, [])
  useEffect(disegna, [disegna, prospettiva])

  // Cambiando reparto la sala cambia: si riparte dall'ingresso.
  useEffect(() => {
    posa.current = posaIniziale(piantaRef.current)
    disegna()
    rifaiMira()
  }, [ingresso, disegna, rifaiMira])

  useEffect(() => {
    if (!destinazione) return
    const qui = posa.current
    const arrivo = typeof destinazione.posa === 'function' ? destinazione.posa(qui) : destinazione.posa
    const da = destinazione.da === 'qui' ? qui : destinazione.da
    const ms = destinazione.ms
    if (!da || !ms) {
      posa.current = arrivo
      disegna()
      rifaiMira()
      return
    }
    // Il cammino lungo il corridoio: un fotogramma alla volta, scrivendo la
    // posa nello stile come per i passi, senza passare da React. Il tempo è
    // quello di orologioViaggio: un fotogramma in ritardo rallenta, non salta.
    const avanza = orologioViaggio()
    let fotogramma = requestAnimationFrame(function passo(ora: number) {
      const t = avanza(ora) / ms
      posa.current = posaDiViaggio(da, arrivo, t)
      disegna()
      if (t < 1) fotogramma = requestAnimationFrame(passo)
      else rifaiMira()
    })
    return () => cancelAnimationFrame(fotogramma)
  }, [destinazione, disegna, rifaiMira])

  useEffect(() => {
    const giù = (e: KeyboardEvent) => {
      if (inPausaRef.current || e.altKey || e.ctrlKey || e.metaKey) return
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return
      if (!(e.code in TASTI) && !e.code.startsWith('Shift')) return
      // Le frecce non devono far scorrere la pagina.
      e.preventDefault()
      premuti.current.add(e.code)
      sveglia()
    }
    const su = (e: KeyboardEvent) => premuti.current.delete(e.code)
    // Cambiando finestra un tasto può restare «premuto» per sempre.
    const via = () => premuti.current.clear()
    window.addEventListener('keydown', giù)
    window.addEventListener('keyup', su)
    window.addEventListener('blur', via)
    return () => {
      window.removeEventListener('keydown', giù)
      window.removeEventListener('keyup', su)
      window.removeEventListener('blur', via)
      if (ciclo.current !== null) cancelAnimationFrame(ciclo.current)
      ciclo.current = null
    }
  }, [sveglia])

  // ── Lo sguardo col mouse ──────────────────────────────────────────────────

  const blocca = useCallback(() => {
    const el = contenitore.current
    if (!el || typeof el.requestPointerLock !== 'function') return
    try {
      // I movimenti grezzi del mouse, dove il browser li dà: quelli calcolati
      // dal cursore su Windows facevano scatti (vedi sguardoMouse.ts). Dove
      // l'opzione non c'è si ripiega sulla cattura normale. Nei browser
      // recenti torna una promessa, negli altri niente.
      const chiedi = (grezzo: boolean) =>
        (el.requestPointerLock as (o?: { unadjustedMovement?: boolean }) => Promise<void> | undefined)(grezzo ? { unadjustedMovement: true } : undefined)
      chiedi(true)?.catch?.((e: unknown) => {
        if (e instanceof DOMException && e.name === 'NotSupportedError') chiedi(false)?.catch?.(() => {})
        // Altrimenti rifiutato (succede cliccando subito dopo Esc): si resta
        // col trascinamento, e il prossimo clic riprova.
      })
    } catch {
      // Come sopra, nei browser che lanciano invece di rifiutare.
    }
  }, [])

  useEffect(() => {
    // La sensibilità scelta per questo dispositivo, riletta a ogni cattura
    // (cambiata nelle Impostazioni, vale tornando nella Cineteca).
    let sensibilita = SENSIBILITA_BASE * leggiSensibilita()
    let recenti: number[] = []
    const cambiato = () => {
      const ora = contenitore.current !== null && document.pointerLockElement === contenitore.current
      sensibilita = SENSIBILITA_BASE * leggiSensibilita()
      recenti = []
      bloccatoRef.current = ora
      setBloccato(ora)
      rifaiMira()
    }
    const mosso = (e: MouseEvent) => {
      if (!bloccatoRef.current || inPausaRef.current) return
      // Uno scatto che il mouse non ha fatto si scarta (vedi sguardoMouse.ts).
      if (!movimentoCredibile(recenti, e.movementX, e.movementY)) return
      recenti = ricorda(recenti, e.movementX, e.movementY)
      // Mouse a destra, sguardo a destra; mouse in su, sguardo in su.
      posa.current = guarda(posa.current, e.movementX * sensibilita, -e.movementY * sensibilita)
      disegna()
      rifaiMira()
    }
    document.addEventListener('pointerlockchange', cambiato)
    document.addEventListener('mousemove', mosso)
    return () => {
      document.removeEventListener('pointerlockchange', cambiato)
      document.removeEventListener('mousemove', mosso)
      if (bloccatoRef.current) document.exitPointerLock?.()
    }
  }, [disegna, rifaiMira])

  // Presa una custodia il puntatore torna, per aprirla e cliccare il disco;
  // rimessa a posto, lo sguardo riprende da solo com'era.
  const daRiprendere = useRef(false)
  useEffect(() => {
    if (inPausa) {
      if (!bloccatoRef.current) return
      daRiprendere.current = true
      document.exitPointerLock?.()
    } else if (daRiprendere.current) {
      daRiprendere.current = false
      blocca()
    }
  }, [inPausa, blocca])

  // Trascinare guarda intorno, come in Street View: si afferra la sala. È ciò
  // che resta dove il puntatore non si cattura. Un trascinamento finito sopra
  // una custodia non è un clic sulla custodia.
  const trascinato = useRef(false)
  function iniziaSguardo(e: ReactPointerEvent) {
    if (e.button !== 0 || inPausa || bloccatoRef.current) return
    trascinato.current = false
    let ultimo = { x: e.clientX, y: e.clientY }
    const partenza = ultimo
    const sposta = (ev: PointerEvent) => {
      if (!trascinato.current && Math.hypot(ev.clientX - partenza.x, ev.clientY - partenza.y) < 6) return
      trascinato.current = true
      posa.current = guarda(posa.current, -(ev.clientX - ultimo.x) * 0.004, (ev.clientY - ultimo.y) * 0.003)
      ultimo = { x: ev.clientX, y: ev.clientY }
      disegna()
    }
    const fine = () => {
      window.removeEventListener('pointermove', sposta)
      window.removeEventListener('pointerup', fine)
      window.removeEventListener('pointercancel', fine)
    }
    window.addEventListener('pointermove', sposta)
    window.addEventListener('pointerup', fine)
    window.addEventListener('pointercancel', fine)
  }

  // I clic nella sala, prima che arrivino a destinazione.
  const dalMirino = useRef(false)
  function clic(e: ReactMouseEvent) {
    if (trascinato.current) {
      trascinato.current = false
      e.stopPropagation()
      e.preventDefault()
      return
    }
    // Il clic che il mirino stesso manda alla custodia: deve passare.
    if (dalMirino.current) return
    if (bloccatoRef.current) {
      // Col puntatore catturato il clic arriva alla sala, non alla custodia:
      // lo si gira a quella davanti al mirino.
      e.stopPropagation()
      e.preventDefault()
      const el = mirataEl.current
      if (!el) return
      dalMirino.current = true
      try {
        el.click()
      } finally {
        dalMirino.current = false
      }
      return
    }
    // Un clic nella sala, non su una custodia né su un comando: si entra
    // nello sguardo col mouse.
    if (!(e.target as HTMLElement).closest('button, a, select, input')) blocca()
  }

  // La rotella cammina: avanti verso lo schermo, indietro verso di sé.
  useEffect(() => {
    const el = contenitore.current
    if (!el) return
    const rotella = (e: WheelEvent) => {
      if (inPausaRef.current) return
      e.preventDefault()
      posa.current = muovi(posa.current, { avanti: -Math.sign(e.deltaY), lato: 0, gira: 0 }, Math.min(Math.abs(e.deltaY), 120) / 1000, piantaRef.current)
      disegna()
      rifaiMira()
    }
    el.addEventListener('wheel', rotella, { passive: false })
    return () => el.removeEventListener('wheel', rotella)
  }, [disegna, rifaiMira])

  // Con Tab da una custodia all'altra ci si porta davanti al suo scaffale:
  // altrimenti il focus finirebbe su una custodia alle spalle.
  const segui = useCallback(
    (m: Modulo, e: FocusEvent) => {
      let daTastiera = false
      try {
        daTastiera = (e.target as HTMLElement).matches(':focus-visible')
      } catch {
        // Un browser senza :focus-visible: meglio non spostarsi che spostarsi a ogni clic.
      }
      if (!daTastiera) return
      posa.current = davantiA(m)
      disegna()
    },
    [disegna],
  )

  // I pulsanti a schermo: per chi non ha la tastiera, si tengono premuti.
  const tieni = (codice: string) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      e.stopPropagation()
      premuti.current.add(codice)
      sveglia()
    },
    onPointerUp: () => premuti.current.delete(codice),
    onPointerLeave: () => premuti.current.delete(codice),
    onPointerCancel: () => premuti.current.delete(codice),
  })

  // La levetta: comandi da 0 a 1 mentre la si spinge, fermi quando la si lascia.
  const muoviLevetta = useCallback(
    (c: Comandi) => {
      levetta.current = c
      if (!fermo(c)) sveglia()
    },
    [sveglia],
  )

  return {
    contenitore,
    sala,
    prospettiva,
    // La trasformazione al primo disegno; poi la scrive `disegna`.
    trasformazione: trasformazioneSala(posa.current, prospettiva),
    bloccato,
    mirata,
    iniziaSguardo,
    clic,
    segui,
    tieni,
    muoviLevetta,
  }
}
