import { Link } from 'react-router-dom'
import { MediaRow } from './MediaRow'
import type { Kind } from '../lib/filtriRicerca'
import type { Genre, MediaItem, TmdbType } from '../lib/types'

// La scheda Titoli di Cerca a campo vuoto: cosa è di tendenza (secondo il
// Tipo scelto) e i generi da sfogliare.
export default function AnteprimaTitoli({
  trending,
  kind,
  genreBrowseType,
  genres,
}: {
  trending: MediaItem[]
  kind: Kind
  genreBrowseType: TmdbType
  genres: Genre[]
}) {
  return (
    <div className="space-y-10">
      {trending.length > 0 && (
        <div>
          <h2 className="mb-4 font-display text-xl tracking-wide text-zinc-100">
            🔥 Di tendenza ora
            {kind === 'movie' ? ' · Film' : kind === 'tv' ? ' · Serie TV' : ''}
          </h2>
          <MediaRow items={trending} />
        </div>
      )}
      <div>
        <h2 className="mb-4 font-display text-xl tracking-wide text-zinc-100">
          🎭 Sfoglia per genere
          <span className="ml-2 text-sm font-normal text-zinc-500">
            {genreBrowseType === 'tv' ? 'Serie TV' : 'Film'}
          </span>
        </h2>
        <div className="flex flex-wrap gap-3">
          {genres.map((g) => (
            <Link
              key={g.id}
              to={`/genre/${genreBrowseType}/${g.id}`}
              className="rounded-xl border border-theatre-700 bg-theatre-900/60 px-5 py-3 text-sm font-medium text-zinc-200 transition hover:-translate-y-0.5 hover:border-projector/40 hover:text-projector"
            >
              {g.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
