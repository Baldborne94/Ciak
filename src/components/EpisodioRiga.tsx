import { Link } from 'react-router-dom'
import type { Episode } from '../lib/types'

const STILL_BASE = 'https://image.tmdb.org/t/p/w300'

// Un episodio nell'elenco della stagione, come sulle piattaforme di streaming:
// il fotogramma grande a sinistra, accanto il titolo, «E1 · 63 min» e la trama.
// Con `nascosto` (modalità senza spoiler, episodio non visto) la trama non c'è
// proprio — non è solo coperta: un lettore di schermo o una ricerca nella
// pagina la leggerebbero lo stesso — e il fotogramma è sfocato, finché
// «Mostra la trama» non la chiede.
//
// È una griglia, non una fila: sul telefono il fotogramma è piccolo e la trama
// gli passa sotto a tutta larghezza (accanto, in una colonna di cento pixel,
// erano tre parole per riga); da sm in su la trama sta sotto il titolo e il
// fotogramma occupa le due righe.
export default function EpisodioRiga({
  episodio: e,
  visto,
  evidenziato,
  nascosto,
  prossimo = false,
  onRivela,
  onSegna,
  guarda,
}: {
  episodio: Episode
  visto: boolean
  evidenziato: boolean
  nascosto: boolean
  // L'episodio da cui riprendere (episodioDaRiprendere): porta l'etichetta
  // «Prossimo» sul fotogramma e un fondo appena più chiaro.
  prossimo?: boolean
  onRivela: () => void
  // Assente senza login: non c'è dove salvare la spunta.
  onSegna?: () => void
  // Il file dell'episodio nella videoteca: «▶» lo fa partire da qui.
  guarda?: { to: string; titolo: string; file: string | null }
}) {
  const dati = [
    `E${e.episodeNumber}`,
    e.runtime ? `${e.runtime} min` : null,
    e.airDate ? new Date(e.airDate).toLocaleDateString('it-IT') : null,
  ].filter(Boolean)
  return (
    <div
      className={`grid grid-cols-[7rem_minmax(0,1fr)_auto] gap-x-3 gap-y-2 rounded-xl border p-3 transition sm:grid-cols-[14rem_minmax(0,1fr)_auto] sm:grid-rows-[auto_1fr] sm:gap-x-5 sm:p-4 lg:grid-cols-[16rem_minmax(0,1fr)_auto] ${
        evidenziato
          ? 'border-projector bg-projector/10 ring-1 ring-projector/50'
          : prossimo
            ? 'border-theatre-700 bg-theatre-800/70'
            : 'border-transparent hover:bg-theatre-900/70'
      }`}
    >
      <div className="relative col-start-1 row-start-1 aspect-video self-start overflow-hidden rounded-lg bg-theatre-800 sm:row-span-2">
        {e.stillPath ? (
          <img
            src={`${STILL_BASE}${e.stillPath}`}
            // Sfocato, il fotogramma non deve nemmeno descriversi.
            alt={nascosto ? '' : e.name}
            loading="lazy"
            className={`h-full w-full object-cover motion-safe:transition motion-safe:duration-300 ${
              nascosto ? 'scale-110 blur-md' : ''
            }`}
          />
        ) : (
          // Sotto il «▶» la pellicola farebbe solo confusione.
          !guarda && <div className="flex h-full w-full items-center justify-center text-2xl opacity-30">🎞️</div>
        )}
        {guarda && (
          // Tutto il fotogramma fa partire l'episodio, come sulle piattaforme:
          // il cerchio col «▶» resta sempre visibile, perché col dito non c'è
          // un «passarci sopra» che lo faccia comparire.
          <Link
            to={guarda.to}
            state={{ titolo: guarda.titolo, file: guarda.file ?? undefined }}
            aria-label={`Guarda l'episodio ${e.episodeNumber}`}
            title="Guarda dalla videoteca"
            className="group absolute inset-0 flex items-center justify-center bg-black/20 transition hover:bg-black/40"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-projector text-base text-theatre-950 shadow-lg transition group-hover:scale-110 sm:h-12 sm:w-12 sm:text-xl">
              ▶
            </span>
          </Link>
        )}
        {prossimo && (
          // Chiaro col testo scuro, non del colore del tema: sopra un
          // fotogramma qualunque è l'unico che si legge sempre. Non prende i
          // clic: sotto c'è il «▶».
          <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-theatre-950 shadow sm:left-2 sm:top-2 sm:text-xs">
            Prossimo
          </span>
        )}
        {/* Visto: la barra piena sotto il fotogramma, come un episodio finito
            sulle piattaforme. Decorativa: lo dice già la spunta accanto. */}
        {visto && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-projector" />}
      </div>

      <div className="col-start-2 row-start-1 min-w-0 self-center sm:self-start">
        <h3 className="text-base font-semibold leading-snug text-zinc-100 sm:text-lg">{e.name}</h3>
        <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
          {dati.join(' · ')}
          {e.voteAverage > 0 && <span className="ml-2 text-projector">★ {e.voteAverage.toFixed(1)}</span>}
        </p>
      </div>

      {(nascosto || e.overview) && (
        <div className="col-span-3 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2">
          {nascosto ? (
            <button
              type="button"
              onClick={onRivela}
              aria-label={`Mostra la trama dell'episodio ${e.episodeNumber}`}
              className="text-sm text-zinc-500 underline decoration-dotted underline-offset-4 hover:text-projector"
            >
              🙈 Mostra la trama
            </button>
          ) : (
            <p className="line-clamp-3 text-sm leading-relaxed text-zinc-400">{e.overview}</p>
          )}
        </div>
      )}

      {onSegna && (
        <button
          onClick={onSegna}
          aria-label={visto ? 'Segna come da vedere' : 'Segna come visto'}
          title={visto ? 'Visto' : 'Segna come visto'}
          className={`col-start-3 row-start-1 flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-full border text-sm transition sm:row-span-2 ${
            visto
              ? 'border-projector bg-projector text-theatre-950'
              : 'border-zinc-600 text-zinc-500 hover:border-projector/60 hover:text-projector'
          }`}
        >
          ✓
        </button>
      )}
    </div>
  )
}
