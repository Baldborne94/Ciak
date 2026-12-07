import CopertinaCustodia from './CopertinaCustodia'
import LogoTitolo from './LogoTitolo'
import { backdropUrl, posterUrl } from '../lib/tmdb'
import { rigaScena } from '../lib/vetrina'
import type { Scena } from '../lib/sceneTitoli'
import type { VoceGriglia } from '../lib/grigliaVideoteca'
import type { Custodia } from '../lib/negozio'

// Una scheda orizzontale delle file della vetrina, come sulle piattaforme:
// la scena del film a tutta scheda col suo logo sopra, e sotto una riga sola
// («★ 8,2 · 1986 · Film»). Finché la scena non c'è (o per ciò che TMDB non
// conosce) c'è la locandina, intera, sulla sua stessa immagine sfocata: la
// fila non ha mai buchi né sagome. Il clic fa partire il disco.
export default function SchedaScena({
  voce: { custodia: c, progresso, nota, qualita },
  scena,
  etichetta,
  onApri,
}: {
  voce: VoceGriglia
  scena: Scena | undefined
  // «Nuovo», «Episodio nuovo»: in basso, al centro, sulla scena.
  etichetta?: string | null
  onApri: (c: Custodia) => void
}) {
  // La miniatura di un video di YouTube è già una scena.
  const immagine = scena?.immagine ? backdropUrl(scena.immagine, 'w780') : c.canale && c.copertina ? c.copertina : null
  const sfocata = c.copertina ?? posterUrl(c.poster, 'w185')
  return (
    <button
      type="button"
      onClick={() => onApri(c)}
      aria-label={`${c.titolo}${c.anno ? ` (${c.anno.slice(0, 4)})` : ''}${nota ? ` · ${nota}` : ''}`}
      className="group block w-full text-left outline-none"
    >
      <span className="relative block aspect-video overflow-hidden rounded-xl bg-theatre-800 shadow-lg ring-projector transition duration-200 group-hover:-translate-y-1 group-hover:shadow-2xl group-focus-visible:ring-4">
        {immagine ? (
          <>
            <img src={immagine} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
            <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
            <span aria-hidden="true" className="absolute inset-x-3 bottom-3 flex h-[42%] items-end">
              <LogoTitolo titolo="" logo={scena?.logo} misura="w300" className="max-h-full max-w-[70%]">
                <span className="line-clamp-2 font-display text-2xl leading-none tracking-wide text-zinc-50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">{c.titolo}</span>
              </LogoTitolo>
            </span>
          </>
        ) : (
          <>
            {sfocata && <img src={sfocata} alt="" draggable={false} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-xl" />}
            <span className="absolute inset-0 flex justify-center">
              <span className="block aspect-[2/3] h-full">
                <CopertinaCustodia custodia={c} misura="w342" />
              </span>
            </span>
          </>
        )}
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100 group-focus-visible:bg-black/30 group-focus-visible:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-projector text-xl text-theatre-950 shadow-lg">▶</span>
        </span>
        {qualita && <span className="absolute right-2 top-2 rounded bg-black/75 px-1.5 text-[10px] font-bold leading-4 text-zinc-100">{qualita}</span>}
        {etichetta && (
          <span className="absolute bottom-2 right-2 rounded bg-curtain px-2 py-0.5 text-[11px] font-semibold leading-4 text-white shadow">{etichetta}</span>
        )}
        {progresso !== null && progresso > 0 && (
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-black/60">
            <span className="block h-full bg-projector" style={{ width: `${Math.round(Math.min(1, progresso) * 100)}%` }} />
          </span>
        )}
      </span>
      <span className="mt-2 block truncate text-sm font-medium text-zinc-100 group-hover:text-projector">{c.titolo}</span>
      <span className="block truncate text-xs tracking-wide text-zinc-500">{rigaScena(c, scena?.voto, [nota])}</span>
    </button>
  )
}
