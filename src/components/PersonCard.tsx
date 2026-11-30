import { Link } from 'react-router-dom'
import { profileUrl } from '../lib/tmdb'
import type { Person } from '../lib/types'

// Il reparto di TMDB (known_for_department) detto come lo direbbe una persona.
const ROLE_LABEL: Record<string, string> = {
  Acting: 'Attore',
  Directing: 'Regista',
  Sound: 'Compositore',
  Writing: 'Sceneggiatore',
  Production: 'Produttore',
  Camera: 'Direttore della fotografia',
}

// Una persona nei risultati di Cerca (e fra gli attori celebri).
export default function PersonCard({ p }: { p: Person }) {
  const photo = profileUrl(p.profilePath)
  return (
    <Link
      to={`/person/${p.id}`}
      className="group rounded-xl border border-theatre-800 bg-theatre-900 p-3 text-center transition hover:-translate-y-1 hover:border-projector/40"
    >
      <div className="mx-auto aspect-square w-full overflow-hidden rounded-full border border-theatre-700 bg-theatre-800">
        {photo ? (
          <img src={photo} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-3xl opacity-30">👤</div>
        )}
      </div>
      <p className="mt-2 line-clamp-1 text-sm font-semibold text-zinc-100">{p.name}</p>
      <p className="line-clamp-1 text-xs text-projector/70">
        {p.department ? ROLE_LABEL[p.department] ?? p.department : ''}
      </p>
      {p.knownFor && <p className="line-clamp-1 text-xs text-zinc-500">{p.knownFor}</p>}
    </Link>
  )
}
