import { posterUrl } from '../lib/tmdb'
import type { Custodia } from '../lib/negozio'

// La copertina di una custodia: la locandina (o la copertina scelta), il
// mosaico dei film per un cofanetto che un'immagine sua non ce l'ha, o il
// titolo scritto. Il mosaico c'è perché la locandina del primo film su un
// cofanetto lo faceva scambiare per quel film da solo.
export default function CopertinaCustodia({ custodia: c, misura, grande = false }: { custodia: Custodia; misura: 'w185' | 'w342'; grande?: boolean }) {
  const mosaico = c.mosaico && c.mosaico.length >= 2 ? c.mosaico : null
  if (mosaico) {
    return (
      <span className="relative grid h-full w-full grid-cols-2 bg-black" data-testid="mosaico">
        {mosaico.map((p, i) => (
          <img
            key={p}
            src={posterUrl(p, 'w185') ?? undefined}
            alt=""
            draggable={false}
            // Tre film: il terzo prende tutta la fila di sotto.
            className={`h-full w-full object-cover ${mosaico.length === 3 && i === 2 ? 'col-span-2' : ''}`}
          />
        ))}
        {/* Il nome della collezione, come sulla costa di un cofanetto vero. */}
        <span
          className={`absolute inset-x-0 bottom-0 bg-black/80 text-center font-display leading-tight tracking-wide text-projector ${grande ? 'px-2 py-2 text-2xl' : 'px-1 py-1 text-sm'}`}
        >
          {c.titolo}
        </span>
      </span>
    )
  }
  const url = c.copertina ?? posterUrl(c.poster, misura)
  if (url) return <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
  return (
    <span
      className={`flex h-full w-full items-center justify-center bg-gradient-to-b from-theatre-700 to-theatre-900 p-1 text-center font-semibold leading-tight text-zinc-200 ${grande ? 'font-display text-2xl' : 'text-sm'}`}
    >
      {c.titolo}
    </span>
  )
}
