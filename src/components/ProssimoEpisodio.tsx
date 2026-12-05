import { useEffect, useRef, useState } from 'react'
import { SECONDI_AL_PROSSIMO } from '../lib/sigle'

// L'episodio dopo, in basso a destra sopra la barra del tempo, come sulle
// piattaforme di streaming: il fotogramma, «Prossimo · S27 · E5», il titolo,
// «Guarda ora» e «Annulla». Durante la sigla finale dice che partirà alla
// fine; a episodio finito conta alla rovescia e poi parte, come una
// maratona. «Annulla» ferma tutto per questo episodio: chi l'ha chiuso non
// vuole che riparta da solo. Prima era una riga sola, «S1E2 fra 10 s», che
// non diceva quale episodio fosse.

interface Props {
  etichetta: string // «S1E2», «Speciale 3»
  finito: boolean
  onVai: () => void
  secondi?: number
  // Dal catalogo, quando lo sa: il titolo e il fotogramma dell'episodio.
  titolo?: string | null
  immagine?: string | null
  // Il film dopo in una maratona (vedi maratona.ts): l'etichetta è «3 di 60».
  cosa?: 'episodio' | 'film'
}

// «S27E5» → «S27 · E5», più leggibile in piccolo.
const leggibile = (etichetta: string) => etichetta.replace(/^S(\d+)E(\d+)$/, 'S$1 · E$2')

export default function ProssimoEpisodio({ etichetta, finito, onVai, secondi = SECONDI_AL_PROSSIMO, titolo = null, immagine = null, cosa = 'episodio' }: Props) {
  const [chiuso, setChiuso] = useState(false)
  const [restano, setRestano] = useState(secondi)
  // Una volta sola: la pagina che si ridisegna mentre cambia episodio non
  // deve farlo partire due volte.
  const partito = useRef(false)

  // Il conto riparte ogni volta che l'episodio finisce: chi torna indietro e
  // lo rivede fino in fondo non trova il conto già a metà.
  useEffect(() => {
    if (!finito || chiuso) return
    setRestano(secondi)
    const giro = setInterval(() => setRestano((s) => s - 1), 1000)
    return () => clearInterval(giro)
  }, [finito, chiuso, secondi])

  useEffect(() => {
    if (!finito || chiuso || restano > 0 || partito.current) return
    partito.current = true
    onVai()
  }, [finito, chiuso, restano, onVai])

  if (chiuso) return null

  return (
    <div
      role="region"
      aria-label={cosa === 'film' ? 'Prossimo film' : 'Prossimo episodio'}
      className="flex max-w-[min(40rem,calc(100vw-1rem))] items-center gap-4 rounded-2xl border border-white/15 bg-black/85 p-3 text-zinc-100 shadow-2xl backdrop-blur sm:p-4"
    >
      {immagine && <img src={immagine} alt="" className="hidden aspect-video w-36 shrink-0 rounded-lg object-cover sm:block md:w-44" />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-red-500">Prossimo · {leggibile(etichetta)}</p>
        {titolo && <p className="line-clamp-2 font-semibold leading-tight text-zinc-50 sm:text-lg">{titolo}</p>}
        <p className="text-xs text-zinc-400 sm:text-sm">{finito ? `Inizia fra ${Math.max(0, restano)} s` : `Inizia alla fine di questo ${cosa}`}</p>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1 sm:flex-row sm:items-center sm:gap-3">
        <button type="button" onClick={onVai} className="rounded-lg bg-zinc-100 px-4 py-2 text-sm font-semibold text-black transition hover:bg-white">
          ▶ Guarda ora
        </button>
        <button type="button" onClick={() => setChiuso(true)} className="px-2 py-2 text-sm text-zinc-400 transition hover:text-zinc-100">
          Annulla
        </button>
      </div>
    </div>
  )
}
