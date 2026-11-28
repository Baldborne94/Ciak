import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { posterUrl } from '../lib/tmdb'
import {
  ALTEZZA_MODULO,
  LARGHEZZA_MODULO,
  MISURE,
  davantiA,
  guarda,
  muovi,
  posaIniziale,
  trasformazioneSala,
  type Comandi,
  type Custodia,
  type Modulo,
  type Pianta,
  type Posa,
} from '../lib/negozio'

// La sala del videonoleggio, in 3D col CSS: ogni parete, scaffale e custodia
// è un elemento della pagina girato nello spazio, non un disegno su un
// canvas. Costa meno di una libreria 3D, e soprattutto le custodie restano
// pulsanti veri: si cliccano, si raggiungono con Tab e i test le trovano per
// nome come in ogni altra pagina.
//
// La posa (dove si sta, dove si guarda) vive in una ref e si scrive
// direttamente nello stile della sala a ogni fotogramma: passare da React a
// ogni passo vorrebbe dire riconfrontare centinaia di custodie sessanta volte
// al secondo.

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

const fermo = (c: Comandi) => c.avanti === 0 && c.lato === 0 && c.gira === 0

// Un piano nello spazio: centrato in (x, altezza, z), girato di `y` gradi
// attorno alla verticale e di `x` attorno all'orizzontale.
function piano(x: number, altezza: number, z: number, larghezza: number, alto: number, giro: { y?: number; x?: number } = {}): CSSProperties {
  return {
    position: 'absolute',
    left: -larghezza / 2,
    top: -alto / 2,
    width: larghezza,
    height: alto,
    transform: `translate3d(${x}px, ${-altezza}px, ${z}px) rotateY(${giro.y ?? 0}deg) rotateX(${giro.x ?? 0}deg)`,
  }
}

// Più alta degli scaffali: sopra le gondole c'è posto per l'insegna appesa.
const ALTEZZA_SALA = 680

export default function Negozio3D({
  pianta,
  ingresso,
  destinazione,
  inPausa,
  onScegli,
}: {
  pianta: Pianta
  // Cambia quando si cambia reparto: si torna all'ingresso.
  ingresso: string
  // «Vai al reparto»: dove portarsi. `n` cambia a ogni richiesta, anche per
  // lo stesso posto.
  destinazione: { posa: Posa; n: number } | null
  // Con una custodia in mano la sala non risponde ai tasti.
  inPausa: boolean
  onScegli: (c: Custodia) => void
}) {
  const contenitore = useRef<HTMLDivElement>(null)
  const sala = useRef<HTMLDivElement>(null)
  const posa = useRef<Posa>(posaIniziale(pianta))
  const premuti = useRef(new Set<string>())
  const ciclo = useRef<number | null>(null)
  const inPausaRef = useRef(inPausa)
  inPausaRef.current = inPausa
  const piantaRef = useRef(pianta)
  piantaRef.current = pianta
  const [prospettiva, setProspettiva] = useState(() => Math.round((typeof window === 'undefined' ? 700 : window.innerHeight) * 0.85))
  const prospettivaRef = useRef(prospettiva)
  prospettivaRef.current = prospettiva

  const disegna = useCallback(() => {
    if (sala.current) sala.current.style.transform = trasformazioneSala(posa.current, prospettivaRef.current)
  }, [])

  const passo = useCallback(() => {
    let prima = performance.now()
    const avanza = (ora: number) => {
      const c = comandiDa(premuti.current)
      if (fermo(c) || inPausaRef.current) {
        ciclo.current = null
        return
      }
      posa.current = muovi(posa.current, c, (ora - prima) / 1000, piantaRef.current)
      prima = ora
      disegna()
      ciclo.current = requestAnimationFrame(avanza)
    }
    if (ciclo.current === null) ciclo.current = requestAnimationFrame(avanza)
  }, [disegna])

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
  }, [ingresso, disegna])

  useEffect(() => {
    if (!destinazione) return
    posa.current = destinazione.posa
    disegna()
  }, [destinazione, disegna])

  useEffect(() => {
    const giù = (e: KeyboardEvent) => {
      if (inPausaRef.current || e.altKey || e.ctrlKey || e.metaKey) return
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return
      if (!(e.code in TASTI) && !e.code.startsWith('Shift')) return
      // Le frecce non devono far scorrere la pagina.
      e.preventDefault()
      premuti.current.add(e.code)
      passo()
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
    }
  }, [passo])

  // Trascinare guarda intorno, come in Street View: si afferra la sala.
  // Un trascinamento finito sopra una custodia non è un clic sulla custodia.
  const trascinato = useRef(false)
  function iniziaSguardo(e: ReactPointerEvent) {
    if (e.button !== 0 || inPausa) return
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

  // La rotella cammina: avanti verso lo schermo, indietro verso di sé.
  useEffect(() => {
    const el = contenitore.current
    if (!el) return
    const rotella = (e: WheelEvent) => {
      if (inPausaRef.current) return
      e.preventDefault()
      posa.current = muovi(posa.current, { avanti: -Math.sign(e.deltaY), lato: 0, gira: 0 }, Math.min(Math.abs(e.deltaY), 120) / 1000, piantaRef.current)
      disegna()
    }
    el.addEventListener('wheel', rotella, { passive: false })
    return () => el.removeEventListener('wheel', rotella)
  }, [disegna])

  // Con Tab da una custodia all'altra ci si porta davanti al suo scaffale:
  // altrimenti il focus finirebbe su una custodia alle spalle.
  const segui = useCallback(
    (m: Modulo, e: React.FocusEvent) => {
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
      passo()
    },
    onPointerUp: () => premuti.current.delete(codice),
    onPointerLeave: () => premuti.current.delete(codice),
    onPointerCancel: () => premuti.current.delete(codice),
  })

  const s = pianta.stanza
  const larghezza = s.x1 - s.x0
  const profondita = s.z1 - s.z0
  const cx = (s.x0 + s.x1) / 2
  const cz = (s.z0 + s.z1) / 2

  return (
    <div
      ref={contenitore}
      className="relative h-full w-full cursor-grab touch-none select-none overflow-clip bg-black active:cursor-grabbing"
      style={{ perspective: prospettiva }}
      onPointerDown={iniziaSguardo}
      onClickCapture={(e) => {
        if (!trascinato.current) return
        trascinato.current = false
        e.stopPropagation()
        e.preventDefault()
      }}
    >
      <div
        ref={sala}
        data-testid="sala"
        className="absolute left-1/2 top-1/2"
        style={{ transformStyle: 'preserve-3d', transform: trasformazioneSala(posa.current, prospettiva) }}
      >
        {/* Il pavimento: la moquette blu dei videonoleggi. */}
        <div
          aria-hidden="true"
          style={{
            ...piano(cx, 0, cz, larghezza, profondita, { x: 90 }),
            background:
              'repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0 14px, transparent 14px 28px), radial-gradient(ellipse at center, #1e2a55 0%, #0d1230 70%)',
          }}
        />
        {/* Il soffitto, con le plafoniere. */}
        <div
          aria-hidden="true"
          style={{
            ...piano(cx, ALTEZZA_SALA, cz, larghezza, profondita, { x: -90 }),
            background:
              'repeating-linear-gradient(90deg, transparent 0 260px, rgba(255,250,230,0.55) 260px 300px, transparent 300px 560px), #15151c',
          }}
        />
        {/* Le pareti. */}
        <div aria-hidden="true" style={{ ...piano(cx, ALTEZZA_SALA / 2, s.z0, larghezza, ALTEZZA_SALA), background: 'linear-gradient(#3a2444, #1d1628)' }} />
        <div aria-hidden="true" style={{ ...piano(cx, ALTEZZA_SALA / 2, s.z1, larghezza, ALTEZZA_SALA, { y: 180 }), background: 'linear-gradient(#1d1426, #0f0c16)' }}>
          {/* L'ingresso: la porta a vetri da cui si è entrati. */}
          <div className="absolute bottom-0 left-1/2 h-[300px] w-[260px] -translate-x-1/2 border-4 border-zinc-600 bg-sky-950/60" />
        </div>
        <div aria-hidden="true" style={{ ...piano(s.x0, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: 90 }), background: 'linear-gradient(90deg, #191424, #221a30)' }} />
        <div aria-hidden="true" style={{ ...piano(s.x1, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: -90 }), background: 'linear-gradient(90deg, #221a30, #191424)' }} />

        {/* L'insegna appesa al soffitto sopra la prima gondola: si legge
            entrando, e al rovescio no (ha due facce). */}
        {pianta.gondole.slice(0, 1).map((g) =>
          [0, 180].map((y) => (
            <p
              key={y}
              aria-hidden="true"
              className="flex items-center justify-center rounded-lg border-4 border-projector/70 bg-black/80 font-display text-projector"
              style={{
                ...piano(0, 570, (g.z0 + g.z1) / 2, 820, 130, { y }),
                backfaceVisibility: 'hidden',
                fontSize: 110,
                lineHeight: 1,
                letterSpacing: '0.12em',
                textShadow: '0 0 18px rgb(var(--colour-projector)), 0 0 50px rgb(var(--colour-projector) / 0.6)',
              }}
            >
              Ciak Video
            </p>
          )),
        )}

        {/* Le gondole: il ripiano in cima, i due fianchi e le due facce. Le
            facce chiudono i posti rimasti senza modulo: senza, da un lato si
            vedrebbe attraverso lo scaffale. */}
        {pianta.gondole.map((g, i) => {
          const gx = (g.x0 + g.x1) / 2
          const gz = (g.z0 + g.z1) / 2
          const lungo = g.x1 - g.x0
          const spesso = g.z1 - g.z0
          const alto = ALTEZZA_MODULO - MISURE.insegna
          return (
            <div key={i} aria-hidden="true" style={{ transformStyle: 'preserve-3d' }}>
              <div style={{ ...piano(gx, alto, gz, lungo, spesso, { x: 90 }), background: '#3a3346' }} />
              <div style={{ ...piano(g.x0, alto / 2, gz, spesso, alto, { y: -90 }), background: '#2b2535' }} />
              <div style={{ ...piano(g.x1, alto / 2, gz, spesso, alto, { y: 90 }), background: '#2b2535' }} />
              <div style={{ ...piano(gx, alto / 2, g.z1, lungo, alto), backfaceVisibility: 'hidden', background: '#221c2b' }} />
              <div style={{ ...piano(gx, alto / 2, g.z0, lungo, alto, { y: 180 }), backfaceVisibility: 'hidden', background: '#221c2b' }} />
            </div>
          )
        })}

        {pianta.moduli.map((m) => (
          <ModuloScaffale key={m.chiave} modulo={m} onScegli={onScegli} onFocus={segui} />
        ))}
      </div>

      {/* I comandi a schermo, per il tablet e per chi preferisce il mouse. */}
      <div className="absolute bottom-4 right-4 grid grid-cols-3 gap-1" onPointerDown={(e) => e.stopPropagation()}>
        <span />
        <button type="button" aria-label="Avanti" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowUp')}>
          ▲
        </button>
        <span />
        <button type="button" aria-label="Gira a sinistra" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowLeft')}>
          ◀
        </button>
        <button type="button" aria-label="Indietro" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowDown')}>
          ▼
        </button>
        <button type="button" aria-label="Gira a destra" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowRight')}>
          ▶
        </button>
      </div>
    </div>
  )
}

// Un modulo dello scaffale: il cartello del reparto e quattro ripiani di
// custodie con la copertina in vista, come nei videonoleggi. Un piano solo:
// dentro, le custodie sono disposte come in una pagina qualunque.
const ModuloScaffale = memo(function ModuloScaffale({
  modulo: m,
  onScegli,
  onFocus,
}: {
  modulo: Modulo
  onScegli: (c: Custodia) => void
  onFocus: (m: Modulo, e: React.FocusEvent) => void
}) {
  const ripiani = Array.from({ length: MISURE.ripiani }, (_, r) => m.custodie.slice(r * MISURE.colonne, (r + 1) * MISURE.colonne))
  return (
    <section
      aria-label={`Reparto ${m.reparto}`}
      onFocus={(e) => onFocus(m, e)}
      className="flex flex-col"
      style={{
        ...piano(m.x, ALTEZZA_MODULO / 2, m.z + m.verso, LARGHEZZA_MODULO, ALTEZZA_MODULO, { y: m.verso === 1 ? 0 : 180 }),
        backfaceVisibility: 'hidden',
        background: 'linear-gradient(#2d2638, #221c2b)',
        padding: `0 ${MISURE.bordo}px`,
      }}
    >
      {/* Il cartello: grande sul primo modulo del reparto, ripetuto sugli altri. */}
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden bg-curtain-dark font-display text-projector"
        style={{ height: MISURE.insegna, margin: `0 -${MISURE.bordo}px`, fontSize: 34, letterSpacing: '0.08em', boxShadow: 'inset 0 -3px 0 rgb(var(--colour-projector) / 0.6)' }}
      >
        {m.primo ? <h2 className="truncate px-2">{m.reparto}</h2> : <span aria-hidden="true" className="truncate px-2 opacity-80">{m.reparto}</span>}
      </div>
      {ripiani.map((fila, r) => (
        <div
          key={r}
          className="flex shrink-0 items-end"
          style={{ height: MISURE.ripiano, gap: MISURE.passo - MISURE.custodiaL, paddingLeft: (MISURE.passo - MISURE.custodiaL) / 2, borderBottom: '6px solid #4a4058' }}
        >
          {fila.map((c) => (
            <CopertinaSulloScaffale key={c.id} custodia={c} onScegli={onScegli} />
          ))}
        </div>
      ))}
      <div className="shrink-0" style={{ height: MISURE.base }} />
    </section>
  )
})

function CopertinaSulloScaffale({ custodia: c, onScegli }: { custodia: Custodia; onScegli: (c: Custodia) => void }) {
  const url = posterUrl(c.poster, 'w185')
  return (
    <button
      type="button"
      aria-label={`${c.titolo}${c.anno ? ` (${c.anno.slice(0, 4)})` : ''}`}
      title={c.titolo}
      onClick={() => onScegli(c)}
      className="relative mb-1 shrink-0 overflow-hidden rounded-[2px] bg-zinc-800 shadow-[2px_2px_4px_rgba(0,0,0,0.6)] outline-none ring-projector transition-transform hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:ring-2"
      style={{ width: MISURE.custodiaL, height: MISURE.custodiaA }}
    >
      {url ? (
        <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-b from-theatre-700 to-theatre-900 p-0.5 text-center text-[7px] font-semibold leading-tight text-zinc-200">
          {c.titolo}
        </span>
      )}
      {c.tipo === 'serie' && <span className="absolute inset-x-0 top-0 bg-curtain/90 text-[6px] font-bold uppercase tracking-wider text-white">Serie</span>}
      {c.disco.stato === 'visto' && <span className="absolute bottom-0.5 right-0.5 rounded-full bg-black/70 px-0.5 text-[7px] text-emerald-300">✓</span>}
    </button>
  )
}
