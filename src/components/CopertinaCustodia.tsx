import { useState } from 'react'
import { logoUrl, posterUrl } from '../lib/tmdb'
import type { Custodia } from '../lib/negozio'

// La copertina di una custodia: la locandina (o la copertina scelta), il
// mosaico dei film per un cofanetto che un'immagine sua non ce l'ha, o il
// titolo scritto. Il mosaico c'è perché la locandina del primo film su un
// cofanetto lo faceva scambiare per quel film da solo.
export default function CopertinaCustodia({ custodia: c, misura, grande = false }: { custodia: Custodia; misura: 'w185' | 'w342' | 'w500'; grande?: boolean }) {
  const [rotta, setRotta] = useState(false)
  const mosaico = c.mosaico && c.mosaico.length >= 2 ? c.mosaico : null
  // Il logo dello studio, quando i film lo hanno in comune: «Disney · Pixar»,
  // «Studio Ghibli» in alto, e sotto una fila di locandine. I loghi di TMDB
  // sono trasparenti e quasi sempre scuri: su un fondo chiaro si leggono.
  if (mosaico && c.loghi && c.loghi.length > 0) {
    return (
      <span className="flex h-full w-full flex-col bg-gradient-to-b from-sky-100 to-sky-300" data-testid="loghi">
        <span className="flex min-h-0 flex-[3] flex-col items-center justify-center gap-1 p-2">
          {c.loghi.map((l) => (
            <img key={l.nome} src={logoUrl(l.logo, 'w300') ?? undefined} alt={l.nome} draggable={false} className="max-h-[45%] min-h-0 max-w-[85%] object-contain" />
          ))}
        </span>
        {/* Tante colonne quanti film (al più quattro): con tre, una quarta vuota sembrava un disco mancante. */}
        <span className="grid min-h-0 flex-[2] gap-px bg-black" style={{ gridTemplateColumns: `repeat(${Math.min(4, mosaico.length)}, 1fr)` }}>
          {mosaico.slice(0, 4).map((p) => (
            <img key={p} src={posterUrl(p, 'w185') ?? undefined} alt="" draggable={false} className="h-full w-full object-cover" />
          ))}
        </span>
      </span>
    )
  }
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
        {/* Il nome della collezione solo in mano, su una riga, come sulla costa
            di un cofanetto vero. Sullo scaffale la copertina è piccola: un nome
            lungo («Looney Tunes Bugs Bunny 80th Anniversary Collection») andava
            a capo sei volte e la copriva tutta. Lì lo dicono il cartellino
            sotto e il nome del pulsante. */}
        {grande && (
          <span className="absolute inset-x-0 bottom-0 truncate bg-black/75 px-2 py-1 text-center font-display text-lg leading-tight tracking-wide text-projector">
            {c.titolo}
          </span>
        )}
      </span>
    )
  }
  const url = c.copertina ?? posterUrl(c.poster, misura)
  // Una locandina che non arriva (tolta da TMDB, rete giù) lasciava sullo
  // scaffale un buco scuro, come se la custodia mancasse: meglio il titolo.
  // In mano la custodia ha le proporzioni di un Blu-ray, più larga di una
  // locandina: riempita, la locandina perdeva il titolo in fondo. Lì si vede
  // intera, e ai lati la stessa locandina sfocata fa da sfondo, come una
  // copertina stampata fino al bordo. Sullo scaffale le proporzioni sono
  // quasi quelle della locandina, e riempire va bene.
  if (url && !rotta && grande)
    return (
      <span className="relative block h-full w-full overflow-hidden bg-black">
        <img src={url} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-xl" />
        <img src={url} alt="" draggable={false} onError={() => setRotta(true)} data-intera="" className="relative h-full w-full object-contain drop-shadow-[0_0_12px_rgba(0,0,0,0.6)]" />
      </span>
    )
  if (url && !rotta) return <img src={url} alt="" draggable={false} onError={() => setRotta(true)} className="h-full w-full object-cover" />
  return (
    <span
      // La scritta si misura sulla custodia (`cqw`), non sulla pagina: sullo
      // scaffale la custodia è piccola e con 14 px fissi «Holmes» non ci
      // stava su una riga, e andava a capo a pezzi («Hol / mes»).
      className={`flex h-full w-full items-center justify-center bg-gradient-to-b from-theatre-700 to-theatre-900 text-center font-semibold leading-tight text-zinc-200 [container-type:inline-size] ${grande ? 'p-2 font-display text-2xl' : ''}`}
    >
      {/* `anywhere`: un nome di file senza spazi («video_senza_nome_123») va a
          capo dove capita, invece di uscire dalla custodia. */}
      <span className={`block max-w-full [overflow-wrap:anywhere] ${grande ? '' : 'px-[6cqw] text-[18cqw]'}`}>{c.titolo}</span>
    </span>
  )
}
