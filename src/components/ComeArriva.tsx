import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useChiusuraMenu } from '../lib/useChiusuraMenu'
import { daMostrare, type Arrivo } from '../lib/comeArriva'

// Il bollino in alto nel lettore, per i video del server di casa: dice se il
// video arriva com'è («4K HDR · diretto») o convertito («convertito a 1080p»),
// e perché (vedi comeArriva.ts). Solo quando c'è da dire (`daMostrare`: un
// 1080p diretto è il caso normale, e il bollino era rumore). C'è coi comandi
// per qualche secondo (`DURATA_BOLLINO_MS`) e sparisce con loro: sempre
// sopra il film sarebbe un marchio. Il perché sta nel suggerimento e nella
// descrizione per i lettori di schermo; toccando il bollino si legge anche
// sul telefono e sul tablet, dove un suggerimento non compare mai.

interface Props {
  // Niente per i video del disco: lì il file è quello, non c'è da dire.
  arrivo: Arrivo | null
  visibile: boolean
  onAperto?: (aperto: boolean) => void // finché si legge il perché, i comandi non spariscono
}

// Quanto resta dopo essere comparso, anche coi comandi in vista: il tempo di
// leggerlo. Fermo sopra un film in pausa, o col mouse sul lettore, copriva
// l'angolo dell'immagine per tutto il tempo.
export const DURATA_BOLLINO_MS = 5000

export default function ComeArriva({ arrivo, visibile, onAperto }: Props) {
  const [aperto, setAperto] = useState(false)
  // Scaduto: è stato in vista i suoi secondi. Torna ogni volta che i comandi
  // ricompaiono; aperto (si legge il perché), sotto il mouse o col fuoco non scade.
  const [scaduto, setScaduto] = useState(false)
  const [tenuto, setTenuto] = useState(false)
  useEffect(() => {
    setScaduto(false)
    if (!visibile || aperto || tenuto) return
    const t = window.setTimeout(() => setScaduto(true), DURATA_BOLLINO_MS)
    return () => window.clearTimeout(t)
  }, [visibile, aperto, tenuto])
  const inVista = visibile && (!scaduto || aperto || tenuto)
  useEffect(() => onAperto?.(aperto), [aperto, onAperto])
  const id = useId()
  const contenitore = useRef<HTMLDivElement>(null)
  const pulsante = useRef<HTMLButtonElement>(null)
  const chiudi = useCallback(() => setAperto(false), [])
  useChiusuraMenu(aperto, chiudi, contenitore, pulsante)

  if (!arrivo || !daMostrare(arrivo)) return null
  return (
    <div
      ref={contenitore}
      onMouseEnter={() => setTenuto(true)}
      onMouseLeave={() => setTenuto(false)}
      onFocus={() => setTenuto(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setTenuto(false)
      }}
      className={`transition-opacity duration-500 ${inVista ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <button
        ref={pulsante}
        type="button"
        onClick={() => setAperto((a) => !a)}
        aria-expanded={aperto}
        aria-label={`Come arriva il video: ${arrivo.etichetta}`}
        aria-describedby={id}
        title={arrivo.motivo}
        className="flex min-h-8 items-center gap-1.5 rounded-lg bg-theatre-950/80 px-2.5 py-1 text-xs font-semibold text-zinc-100 shadow-reel transition hover:bg-theatre-950"
      >
        {/* Il colore non è l'informazione (lo dice la scritta): la accompagna. */}
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${arrivo.convertito ? 'bg-amber-400' : 'bg-emerald-400'}`} />
        {arrivo.etichetta}
      </button>
      {/* Sempre nel DOM: chiuso è la descrizione del pulsante, aperto si legge. */}
      <p
        id={id}
        className={aperto ? 'mt-1 max-w-xs rounded-xl border border-theatre-700 bg-theatre-950/95 p-3 text-sm text-zinc-200 shadow-reel' : 'sr-only'}
      >
        {arrivo.motivo}
      </p>
    </div>
  )
}
