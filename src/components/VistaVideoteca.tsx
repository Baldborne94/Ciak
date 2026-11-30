import { Link } from 'react-router-dom'
import { salvaVistaVideoteca, type VistaVideoteca as Vista } from '../lib/viaggioCineteca'

// L'interruttore fra le due viste della stessa videoteca: l'elenco e la
// cineteca in cui si cammina. Quella scelta resta: riaprendo la videoteca si
// torna lì (vedi viaggioCineteca).
const VISTE: { vista: Vista; etichetta: string; indirizzo: string }[] = [
  { vista: 'elenco', etichetta: '☰ Elenco', indirizzo: '/streaming' },
  { vista: 'cineteca', etichetta: '🎞️ Cineteca', indirizzo: '/streaming/cineteca' },
]

export default function VistaVideoteca({ attuale }: { attuale: Vista }) {
  return (
    <nav aria-label="Vista della videoteca" className="inline-flex shrink-0 whitespace-nowrap rounded-lg border border-theatre-700 p-0.5 text-sm">
      {VISTE.map((v) =>
        v.vista === attuale ? (
          <span key={v.vista} aria-current="page" className="rounded-md bg-theatre-800 px-3 py-1.5 text-projector">
            {v.etichetta}
          </span>
        ) : (
          <Link key={v.vista} to={v.indirizzo} onClick={() => salvaVistaVideoteca(v.vista)} className="rounded-md px-3 py-1.5 text-zinc-400 transition hover:text-zinc-100">
            {v.etichetta}
          </Link>
        ),
      )}
    </nav>
  )
}
