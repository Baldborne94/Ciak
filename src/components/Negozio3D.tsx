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

// Più alta degli scaffali: sopra le gondole c'è posto per i cartelli appesi.
const ALTEZZA_SALA = 680
const PASSO_GONDOLE = MISURE.profondita + MISURE.corridoio
// La parete: scura, con una fascia del colore del proiettore ad altezza
// d'occhio alto. Gira tutta la sala e ne disegna gli spigoli.
const PARETE = 'linear-gradient(#33223f 0 34%, rgb(var(--colour-projector) / 0.85) 34% 38%, #241a30 38% 100%)'
// Le pareti di lato, un tono più scure: è la differenza di luce che fa
// leggere lo spigolo. Un colore e non un filtro: un filtro costringerebbe il
// browser a ridisegnare la parete a ogni passo.
const PARETE_IN_OMBRA = 'linear-gradient(#291b33 0 34%, rgb(var(--colour-projector) / 0.65) 34% 38%, #1c1426 38% 100%)'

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
  // Le plafoniere stanno sopra le corsie: la prima a mezzo passo dalla prima gondola.
  const luci = pianta.gondole.length > 0 ? pianta.gondole[0].x0 - s.x0 + MISURE.profondita / 2 : 0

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
        {/* Il pavimento a piastrelle: le righe che corrono verso il fondo sono
            ciò che fa leggere la profondità a colpo d'occhio. */}
        <div
          aria-hidden="true"
          style={{
            ...piano(cx, 0, cz, larghezza, profondita, { x: 90 }),
            background:
              'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.55) 100%), repeating-conic-gradient(#27356e 0 25%, #1a2450 0 50%) 0 0 / 160px 160px',
          }}
        />
        {/* Il soffitto, con le file di plafoniere sopra le corsie. */}
        <div
          aria-hidden="true"
          style={{
            ...piano(cx, ALTEZZA_SALA, cz, larghezza, profondita, { x: -90 }),
            background: `repeating-linear-gradient(90deg, #17171f 0 ${PASSO_GONDOLE / 2 - 30}px, #fff6dc ${PASSO_GONDOLE / 2 - 30}px ${PASSO_GONDOLE / 2 + 30}px, #17171f ${PASSO_GONDOLE / 2 + 30}px ${PASSO_GONDOLE}px) ${luci}px 0`,
          }}
        />
        {/* Le pareti, con la fascia colorata che gira tutta la sala. In fondo
            l'insegna: è ciò che si vede in fondo alla corsia entrando. */}
        <div aria-hidden="true" style={{ ...piano(cx, ALTEZZA_SALA / 2, s.z0, larghezza, ALTEZZA_SALA), background: PARETE }}>
          <p
            className="absolute inset-x-0 text-center font-display text-projector"
            style={{ top: 150, fontSize: 190, lineHeight: 1, letterSpacing: '0.12em', textShadow: '0 0 24px rgb(var(--colour-projector)), 0 0 70px rgb(var(--colour-projector) / 0.6)' }}
          >
            Ciak Video
          </p>
        </div>
        <div aria-hidden="true" style={{ ...piano(cx, ALTEZZA_SALA / 2, s.z1, larghezza, ALTEZZA_SALA, { y: 180 }), background: PARETE }}>
          {/* La porta a vetri da cui si è entrati. */}
          <div className="absolute bottom-0 left-1/2 h-[330px] w-[280px] -translate-x-1/2 border-[6px] border-zinc-500 bg-sky-950" />
        </div>
        <div aria-hidden="true" style={{ ...piano(s.x0, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: 90 }), background: PARETE_IN_OMBRA }} />
        <div aria-hidden="true" style={{ ...piano(s.x1, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: -90 }), background: PARETE_IN_OMBRA }} />

        {/* Le gondole: il ripiano in cima, le due teste e le due facce lunghe.
            Le facce chiudono i posti rimasti senza modulo: senza, da un lato
            si vedrebbe attraverso lo scaffale. In testa, appeso, il cartello
            coi reparti che la gondola ospita: si legge dall'ingresso. */}
        {pianta.gondole.map((g, i) => {
          const gx = (g.x0 + g.x1) / 2
          const gz = (g.z0 + g.z1) / 2
          const lungo = g.z1 - g.z0
          const spesso = g.x1 - g.x0
          const alto = ALTEZZA_MODULO - MISURE.insegna
          return (
            <div key={i} aria-hidden="true" style={{ transformStyle: 'preserve-3d' }}>
              <div style={{ ...piano(gx, alto, gz, spesso, lungo, { x: 90 }), background: '#4a4158' }} />
              <div style={{ ...piano(gx, alto / 2, g.z1, spesso, alto), backfaceVisibility: 'hidden', background: 'linear-gradient(#3b3349, #2a2435)' }} />
              <div style={{ ...piano(gx, alto / 2, g.z0, spesso, alto, { y: 180 }), backfaceVisibility: 'hidden', background: 'linear-gradient(#3b3349, #2a2435)' }} />
              <div style={{ ...piano(g.x1, alto / 2, gz, lungo, alto, { y: 90 }), backfaceVisibility: 'hidden', background: '#221c2b' }} />
              <div style={{ ...piano(g.x0, alto / 2, gz, lungo, alto, { y: -90 }), backfaceVisibility: 'hidden', background: '#221c2b' }} />
              {g.reparti.length > 0 &&
                [0, 180].map((y) => (
                  <p
                    key={y}
                    className="flex items-center justify-center rounded-md border-2 border-projector/70 bg-black/85 px-3 text-center font-display text-projector"
                    style={{
                      ...piano(gx, ALTEZZA_MODULO + 70, g.z1 - 20, 300, 90, { y }),
                      backfaceVisibility: 'hidden',
                      fontSize: g.reparti.length > 2 ? 24 : 34,
                      lineHeight: 1.05,
                      letterSpacing: '0.06em',
                    }}
                  >
                    {g.reparti.slice(0, 4).join(' · ')}
                    {g.reparti.length > 4 ? ' …' : ''}
                  </p>
                ))}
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
// custodie con la copertina in vista, come nei videonoleggi. I ripiani
// sporgono e le custodie ci stanno appoggiate sopra, un po' avanti rispetto
// al fondo: camminando scorrono a velocità diverse, ed è questo che dà
// spessore allo scaffale invece di farlo sembrare un manifesto.
const SPORGENZA = 14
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
        // Un soffio davanti alla faccia della gondola, per non contendersi lo stesso piano.
        ...piano(m.x + m.verso, ALTEZZA_MODULO / 2, m.z, LARGHEZZA_MODULO, ALTEZZA_MODULO, { y: m.verso * 90 }),
        transformStyle: 'preserve-3d',
      }}
    >
      {/* Il cartello: grande sul primo modulo del reparto, ripetuto sugli altri. */}
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden bg-curtain-dark font-display text-projector"
        style={{ height: MISURE.insegna, backfaceVisibility: 'hidden', fontSize: 34, letterSpacing: '0.08em', boxShadow: 'inset 0 -3px 0 rgb(var(--colour-projector) / 0.6)' }}
      >
        {m.primo ? <h2 className="truncate px-2">{m.reparto}</h2> : <span aria-hidden="true" className="truncate px-2 opacity-80">{m.reparto}</span>}
      </div>
      {ripiani.map((fila, r) => (
        <div
          key={r}
          className="relative shrink-0"
          style={{ height: MISURE.ripiano, transformStyle: 'preserve-3d', backfaceVisibility: 'hidden', background: 'linear-gradient(#15111c, #2d2638 55%)' }}
        >
          {/* Le custodie, appoggiate sul bordo del ripiano. */}
          <div
            className="absolute inset-0 flex items-end border-b-[5px] border-[#72667f]"
            style={{
              backfaceVisibility: 'hidden',
              transform: `translateZ(${SPORGENZA}px)`,
              gap: MISURE.passo - MISURE.custodiaL,
              padding: `0 ${MISURE.bordo + (MISURE.passo - MISURE.custodiaL) / 2}px 1px`,
            }}
          >
            {fila.map((c) => (
              <CopertinaSulloScaffale key={c.id} custodia={c} onScegli={onScegli} />
            ))}
          </div>
          {/* Il ripiano che sporge. */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0"
            style={{ height: SPORGENZA, transformOrigin: '50% 100%', transform: 'rotateX(-90deg)', background: '#5b5069' }}
          />
        </div>
      ))}
      <div aria-hidden="true" className="shrink-0" style={{ height: MISURE.base, backfaceVisibility: 'hidden', background: '#1c1724' }} />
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
      className="relative shrink-0 overflow-hidden rounded-[2px] bg-zinc-800 shadow-[2px_2px_4px_rgba(0,0,0,0.6)] outline-none ring-projector transition-transform hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:ring-2"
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
