import { Link } from 'react-router-dom'
import StarRating from './StarRating'
import { posterUrl } from '../lib/tmdb'
import type { TimelineItem } from '../lib/diaryTimeline'

const BOLLINO_VISTO =
  'rounded-full border border-emerald-600/30 bg-emerald-600/5 px-2 py-0.5 text-[11px] text-emerald-400'

// Una riga della timeline del diario. Le due forme si somigliano ma non sono
// uguali: un titolo segnato "Visto" senza voce di diario non ha nota né si
// rimuove da qui (non c'è una visione da togliere), e il suo bollino dice
// che manca la recensione.
export default function DiaryRow({
  item,
  voto,
  visto = false,
  visioni = 1,
  onVoto,
  onRimuovi,
}: {
  item: TimelineItem
  voto: number | null
  // Solo per le voci del diario: il titolo è anche "Visto" in collezione.
  visto?: boolean
  // Solo per le voci del diario: quante visioni ha l'opera (> 1 = rivisto).
  visioni?: number
  onVoto: (v: number | null) => void
  onRimuovi?: () => void
}) {
  const diario = item.kind === 'diary' ? item.entry : null
  const { title, poster_path, media_type, tmdb_id } = item.kind === 'diary' ? item.entry : item.record
  const poster = posterUrl(poster_path, 'w185')
  const href = `/title/${media_type === 'movie' ? 'movie' : 'tv'}/${tmdb_id}`

  return (
    <div className="group flex gap-4 rounded-xl border border-theatre-800 bg-theatre-900/60 p-3">
      <Link to={href} className="shrink-0">
        <div className="h-24 w-16 overflow-hidden rounded-md bg-theatre-800">
          {poster ? (
            <img src={poster} alt={title} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl opacity-30">🎞️</div>
          )}
        </div>
      </Link>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <Link to={href} className="font-semibold text-zinc-100 hover:text-projector">
            {title}
          </Link>
          {!diario ? (
            <span className={BOLLINO_VISTO} title="Segnato come visto (senza recensione nel diario)">
              ✓ Visto
            </span>
          ) : (
            visto && (
              <span className={BOLLINO_VISTO} title="Segnato come visto nella tua collezione">
                ✓ Visto
              </span>
            )
          )}
          {diario && visioni > 1 && (
            <span
              className="rounded-full border border-projector/30 bg-projector/5 px-2 py-0.5 text-[11px] text-projector"
              title={`${visioni} visioni registrate`}
            >
              🔁 rivisto
            </span>
          )}
        </div>
        <div className="mt-0.5">
          <StarRating value={voto} onChange={onVoto} size="sm" />
        </div>
        {diario?.note && (
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-zinc-400">{diario.note}</p>
        )}
      </div>
      {diario && onRimuovi && (
        <button
          onClick={onRimuovi}
          aria-label="Rimuovi dal diario"
          className="self-start text-zinc-600 transition hover:text-curtain-light focus-visible:opacity-100 group-hover:opacity-100 mouse:opacity-0 tocco:-mr-2 tocco:-mt-2 tocco:p-2 tocco:text-lg"
        >
          ✕
        </button>
      )}
    </div>
  )
}
