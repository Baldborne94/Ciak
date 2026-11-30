import { Link } from 'react-router-dom'
import { posterUrl } from '../lib/tmdb'
import type { Collection } from '../lib/types'

// Una saga nei risultati di Cerca (e fra le saghe celebri).
export default function CollectionCard({ c }: { c: Collection }) {
  const poster = posterUrl(c.posterPath)
  return (
    <Link
      to={`/collection/${c.id}`}
      className="group overflow-hidden rounded-xl border border-theatre-800 bg-theatre-900 transition hover:-translate-y-1 hover:border-projector/40"
    >
      <div className="aspect-[2/3] w-full overflow-hidden bg-theatre-800">
        {poster ? (
          <img src={poster} alt={c.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-4xl opacity-30">📚</div>
        )}
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 text-sm font-semibold text-zinc-100">{c.name}</h3>
      </div>
    </Link>
  )
}
