import { Link } from 'react-router-dom'
import type { Episode } from '../lib/types'

const STILL_BASE = 'https://image.tmdb.org/t/p/w300'

// Un episodio nell'elenco della stagione. Con `nascosto` (modalità senza
// spoiler, episodio non visto) la trama non c'è proprio — non è solo coperta:
// un lettore di schermo o una ricerca nella pagina la leggerebbero lo stesso —
// e il fotogramma è sfocato, finché «Mostra la trama» non la chiede.
export default function EpisodioRiga({
  episodio: e,
  visto,
  evidenziato,
  nascosto,
  onRivela,
  onSegna,
  guarda,
}: {
  episodio: Episode
  visto: boolean
  evidenziato: boolean
  nascosto: boolean
  onRivela: () => void
  // Assente senza login: non c'è dove salvare la spunta.
  onSegna?: () => void
  // Il file dell'episodio nella videoteca: «▶» lo fa partire da qui.
  guarda?: { to: string; titolo: string; file: string | null }
}) {
  return (
    <div
      className={`flex gap-4 rounded-xl border p-3 transition ${
        evidenziato
          ? 'border-projector ring-1 ring-projector/50 bg-projector/10'
          : visto
            ? 'border-projector/30 bg-projector/5'
            : 'border-theatre-800 bg-theatre-900/50'
      }`}
    >
      <div className="hidden h-20 w-36 shrink-0 overflow-hidden rounded-md bg-theatre-800 sm:block">
        {e.stillPath ? (
          <img
            src={`${STILL_BASE}${e.stillPath}`}
            // Sfocato, il fotogramma non deve nemmeno descriversi.
            alt={nascosto ? '' : e.name}
            loading="lazy"
            className={`h-full w-full object-cover motion-safe:transition motion-safe:duration-300 ${
              nascosto ? 'scale-110 blur-md' : visto ? '' : 'opacity-90'
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-2xl opacity-30">🎞️</div>
        )}
      </div>
      <div className="flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-semibold text-zinc-100">
            <span className="text-projector">{e.episodeNumber}.</span> {e.name}
          </h3>
          <div className="flex shrink-0 items-center gap-2 text-xs text-zinc-500">
            {e.voteAverage > 0 && <span className="text-projector">★ {e.voteAverage.toFixed(1)}</span>}
            {e.runtime ? <span>{e.runtime} min</span> : null}
          </div>
        </div>
        {e.airDate && (
          <p className="text-xs text-zinc-500">{new Date(e.airDate).toLocaleDateString('it-IT')}</p>
        )}
        {nascosto ? (
          <button
            type="button"
            onClick={onRivela}
            aria-label={`Mostra la trama dell'episodio ${e.episodeNumber}`}
            className="mt-1 text-sm text-zinc-500 underline decoration-dotted underline-offset-4 hover:text-projector"
          >
            🙈 Mostra la trama
          </button>
        ) : (
          e.overview && <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{e.overview}</p>
        )}
      </div>
      {guarda && (
        <Link
          to={guarda.to}
          state={{ titolo: guarda.titolo, file: guarda.file ?? undefined }}
          aria-label={`Guarda l'episodio ${e.episodeNumber}`}
          title="Guarda dalla videoteca"
          className="flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full bg-projector text-lg text-theatre-950 shadow transition hover:scale-105"
        >
          ▶
        </Link>
      )}
      {onSegna && (
        <button
          onClick={onSegna}
          aria-label={visto ? 'Segna come da vedere' : 'Segna come visto'}
          title={visto ? 'Visto' : 'Segna come visto'}
          className={`self-center flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm transition ${
            visto
              ? 'border-projector bg-projector text-theatre-950'
              : 'border-theatre-600 text-zinc-500 hover:border-projector/60 hover:text-projector'
          }`}
        >
          ✓
        </button>
      )}
    </div>
  )
}
