import { useEffect, useRef, useState, type RefObject } from 'react'

// Sul telefono e sul tablet un tocco sul video lo ferma o lo fa ripartire,
// come nelle app di streaming: i comandi del browser al primo tocco si
// limitano a comparire, e per la pausa serviva un secondo tocco nel punto
// giusto. Due tocchi rapidi ai lati saltano di dieci secondi, come facevano i
// comandi di Chrome che questo strato copre; continuando a toccare lo stesso
// lato si aggiungono altri dieci secondi a ogni tocco (⏩ 20 s, 30 s…), come
// su YouTube, invece di dover ricominciare il doppio tocco. Il segnale compare
// dal lato toccato. Tenendo premuto il video va al doppio della velocità,
// finché non si alza il dito.
//
// La striscia in basso resta scoperta: lì ci sono la barra del tempo e gli
// altri comandi del browser.

// Quanto si aspetta un secondo tocco prima di decidere che era uno solo.
export const ATTESA_DOPPIO_MS = 250
// Dopo un salto, per quanto un altro tocco sullo stesso lato ne aggiunge uno.
export const FINESTRA_RAFFICA_MS = 700
// Quanto tenere premuto per il doppio della velocità.
export const PRESSIONE_LUNGA_MS = 500
const SALTO_SECONDI = 10
const VELOCE = 2

type Lato = 'sinistra' | 'destra' | 'centro'
interface Segnale {
  testo: string
  lato: Lato
  n: number
}

export default function ToccoVideo({
  onAlterna,
  onSalta,
  videoRef,
}: {
  // Mette in pausa o fa ripartire; risponde se ora il video è in pausa.
  onAlterna: () => boolean
  onSalta: (secondi: number) => void
  // Per il doppio della velocità tenendo premuto. Senza, la pressione lunga non fa niente.
  videoRef?: RefObject<HTMLVideoElement>
}) {
  const inAttesa = useRef<ReturnType<typeof setTimeout> | null>(null)
  // La raffica in corso: da che lato, quanti secondi finora, fino a quando vale.
  const raffica = useRef<{ lato: Lato; secondi: number; fino: number } | null>(null)
  const pressione = useRef<{ timer: ReturnType<typeof setTimeout> | null; veloce: boolean; prima: number } | null>(null)
  const [segnale, setSegnale] = useState<Segnale | null>(null)
  const [veloce, setVeloce] = useState(false)
  useEffect(
    () => () => {
      if (inAttesa.current) clearTimeout(inAttesa.current)
      if (pressione.current?.timer) clearTimeout(pressione.current.timer)
    },
    [],
  )
  useEffect(() => {
    if (!segnale) return
    const via = setTimeout(() => setSegnale(null), 700)
    return () => clearTimeout(via)
  }, [segnale])
  const mostra = (testo: string, lato: Lato) => setSegnale((s) => ({ testo, lato, n: (s?.n ?? 0) + 1 }))

  function latoDi(e: React.MouseEvent<HTMLButtonElement>): Lato {
    const r = e.currentTarget.getBoundingClientRect()
    const x = r.width > 0 ? (e.clientX - r.left) / r.width : 0.5
    return x < 1 / 3 ? 'sinistra' : x > 2 / 3 ? 'destra' : 'centro'
  }

  function salto(lato: Lato, secondiFinora: number) {
    const verso = lato === 'sinistra' ? -1 : 1
    onSalta(verso * SALTO_SECONDI)
    const totale = secondiFinora + SALTO_SECONDI
    raffica.current = { lato, secondi: totale, fino: Date.now() + FINESTRA_RAFFICA_MS }
    mostra(lato === 'sinistra' ? `⏪ ${totale} s` : `${totale} s ⏩`, lato)
  }

  function tocco(e: React.MouseEvent<HTMLButtonElement>) {
    // Il clic che chiude una pressione lunga non è un tocco.
    if (pressione.current?.veloce) {
      pressione.current = null
      return
    }
    const lato = latoDi(e)
    // Dentro una raffica, sullo stesso lato: altri dieci secondi, subito.
    const r = raffica.current
    if (r && r.lato === lato && Date.now() < r.fino) {
      salto(lato, r.secondi)
      return
    }
    raffica.current = null
    if (inAttesa.current) {
      // Il secondo tocco: un salto, dal lato toccato. Al centro non vuol dire niente.
      clearTimeout(inAttesa.current)
      inAttesa.current = null
      if (lato !== 'centro') salto(lato, 0)
      return
    }
    inAttesa.current = setTimeout(() => {
      inAttesa.current = null
      mostra(onAlterna() ? '⏸' : '▶', 'centro')
    }, ATTESA_DOPPIO_MS)
  }

  // Tenendo premuto: il doppio della velocità, finché il dito resta giù.
  function giu() {
    const v = videoRef?.current
    if (!v || v.paused) return
    const p = { timer: null as ReturnType<typeof setTimeout> | null, veloce: false, prima: v.playbackRate }
    p.timer = setTimeout(() => {
      p.veloce = true
      v.playbackRate = VELOCE
      setVeloce(true)
    }, PRESSIONE_LUNGA_MS)
    pressione.current = p
  }
  function su() {
    const p = pressione.current
    if (!p) return
    if (p.timer) clearTimeout(p.timer)
    if (p.veloce) {
      const v = videoRef?.current
      if (v) v.playbackRate = p.prima
      setVeloce(false)
      // Resta segnata come veloce: il clic che segue la ignora (vedi tocco).
    } else pressione.current = null
  }

  const posto = segnale?.lato === 'sinistra' ? 'justify-start pl-[12%]' : segnale?.lato === 'destra' ? 'justify-end pr-[12%]' : 'justify-center'
  return (
    <button
      type="button"
      aria-label="Pausa o riprendi"
      onClick={tocco}
      onPointerDown={giu}
      onPointerUp={su}
      onPointerCancel={su}
      onPointerLeave={su}
      onContextMenu={(e) => e.preventDefault()}
      // Niente zoom col doppio tocco, niente riquadro blu al tocco, niente
      // menu del browser tenendo premuto.
      className={`absolute inset-x-0 top-0 bottom-16 flex touch-manipulation select-none items-center [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] ${posto}`}
    >
      {veloce && (
        <span role="status" className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-zinc-100">
          2× ▶▶
        </span>
      )}
      {segnale && (
        <span key={segnale.n} aria-hidden="true" data-lato={segnale.lato} className="rounded-full bg-black/60 px-4 py-2 text-2xl text-zinc-100">
          {segnale.testo}
        </span>
      )}
    </button>
  )
}
