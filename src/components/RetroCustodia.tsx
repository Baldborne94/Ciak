import { backdropUrl } from '../lib/tmdb'
import type { StatoRetro } from '../lib/useRetroCustodia'
import { quantiDischi, type Custodia, type Disco } from '../lib/negozio'

// Il retro della custodia, come quello di un Blu-ray: la fascia blu in alto,
// titolo e slogan, un fotogramma, la trama, e in fondo i crediti in piccolo
// con anno, durata e generi. Di un cofanetto, i film che contiene.
// I dischi di un cofanetto si scelgono anche da qui (`onScegli`): allora il
// retro è quello del film scelto, con «← Tutti i dischi» (`onIndietro`).
// Il trailer si guarda qui, al posto del fotogramma: è sul retro che si
// guarda cosa c'è nel film, non in un riquadro a parte.
// La trama ha lo spazio che resta, e se è lunga scorre: con un titolo su due
// righe e i crediti su tre ne restavano due righe, tagliate a metà frase.

export default function RetroCustodia({
  custodia: c,
  generi,
  retro,
  onTrailer,
  trailer = null,
  onScegli,
  onIndietro,
}: {
  custodia: Custodia
  generi: string[]
  retro: StatoRetro
  onTrailer?: (chiave: string | null) => void
  // Il trailer aperto: si guarda qui, al posto del fotogramma.
  trailer?: string | null
  onScegli?: (d: Disco) => void
  onIndietro?: () => void
}) {
  // Un film in più parti è un film: sul retro la sua trama, non un elenco.
  const cofanetto = c.tipo === 'cofanetto' && !c.parti
  const pronto = retro.stato === 'pronto' ? retro.retro : null
  const durata = pronto?.durata ? `${pronto.durata} min${c.tipo === 'serie' ? ' a episodio' : ''}` : null
  const quanti = quantiDischi(c)
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-sky-900 bg-gradient-to-b from-sky-950 via-zinc-950 to-zinc-950 text-left text-zinc-100">
      <p className="shrink-0 truncate bg-gradient-to-r from-sky-700 to-sky-500 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.2em] text-white">Cineteca · HD</p>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 p-2">
        {onIndietro && (
          <button type="button" onClick={onIndietro} className="shrink-0 self-start text-[8px] uppercase tracking-wider text-sky-300 hover:text-white">
            ← Tutti i dischi
          </button>
        )}
        <p className="line-clamp-2 shrink-0 font-display text-sm leading-none">{c.titolo}</p>
        {pronto?.slogan && <p className="line-clamp-2 shrink-0 text-[8px] italic leading-tight text-sky-200">{pronto.slogan}</p>}
        {trailer ? (
          <>
            <div className="aspect-video w-full shrink-0 overflow-hidden rounded-sm bg-black ring-1 ring-sky-900">
              <iframe src={`https://www.youtube.com/embed/${trailer}?autoplay=1`} title={`Trailer di ${c.titolo}`} className="h-full w-full" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
            </div>
            <button type="button" onClick={() => onTrailer?.(null)} className="shrink-0 self-start text-[8px] uppercase tracking-wider text-sky-300 hover:text-white">
              ✕ Chiudi il trailer
            </button>
          </>
        ) : (
          <>
            {pronto?.immagine && (
              <img src={backdropUrl(pronto.immagine, 'w780') ?? undefined} alt="" draggable={false} className="aspect-[5/2] w-full shrink-0 rounded-sm object-cover ring-1 ring-sky-900" />
            )}
            {pronto?.trailer && onTrailer && (
              <button
                type="button"
                onClick={() => onTrailer(pronto.trailer as string)}
                className="shrink-0 self-start rounded-sm bg-sky-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white hover:bg-sky-500"
              >
                ▶ Trailer
              </button>
            )}
          </>
        )}
        {cofanetto ? (
          <ol className="min-h-0 flex-1 space-y-0.5 overflow-y-auto text-[9px] leading-tight text-zinc-300">
            {c.dischi.map((d, i) => (
              <li key={d.videoId}>
                {onScegli ? (
                  <button type="button" onClick={() => onScegli(d)} className="text-left hover:text-white" title="Il retro di questo disco">
                    <span className="text-sky-300">Disco {i + 1}</span> · {d.titolo}
                    {d.anno && <span className="text-zinc-500"> ({d.anno.slice(0, 4)})</span>}
                  </button>
                ) : (
                  <>
                    <span className="text-sky-300">Disco {i + 1}</span> · {d.titolo}
                    {d.anno && <span className="text-zinc-500"> ({d.anno.slice(0, 4)})</span>}
                  </>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p aria-label="Trama" className="min-h-0 flex-1 overflow-y-auto pr-1 text-[8px] leading-snug text-zinc-300">
            {pronto?.trama ||
              (retro.stato === 'leggo' ? 'Leggo il retro…' : retro.stato === 'pronto' ? 'Il catalogo non ha una trama per questo titolo.' : 'Il retro non si legge: il catalogo non conosce questo titolo, o non risponde.')}
          </p>
        )}
      </div>
      <div className="shrink-0 space-y-0.5 border-t border-sky-900/80 px-2 py-1 text-[7px] uppercase leading-tight tracking-wide text-zinc-400">
        {(c.registi.length > 0 || c.attori.length > 0) && (
          <p className="line-clamp-2">
            {c.registi.length > 0 && `${c.tipo === 'serie' ? 'Di' : 'Regia di'} ${c.registi.slice(0, 2).join(', ')}`}
            {c.registi.length > 0 && c.attori.length > 0 && ' · '}
            {c.attori.length > 0 && `Con ${c.attori.slice(0, 4).join(', ')}`}
          </p>
        )}
        <p className="flex flex-wrap gap-1 text-zinc-200">
          {/* Due generi bastano: con tutti, i bollini andavano su due righe. */}
          {[c.anno?.slice(0, 4), durata, quanti, ...generi.slice(0, 2)].filter(Boolean).map((x) => (
            <span key={x} className="rounded-sm border border-zinc-600 px-1">
              {x}
            </span>
          ))}
        </p>
      </div>
    </div>
  )
}
