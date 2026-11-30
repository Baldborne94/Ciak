import { useCallback } from 'react'
import BrowseList from './BrowseList'
import { getAnime, getCartoons, getPervertitoAnime } from '../lib/tmdb'
import { toBrowseSort, type TitleSort } from '../lib/filtriRicerca'
import type { Genre, MediaItem } from '../lib/types'

const chip = (attivo: boolean) =>
  `rounded-md px-3 py-1.5 text-sm transition ${
    attivo ? 'bg-projector text-theatre-950' : 'bg-theatre-800 text-zinc-300 hover:bg-theatre-700'
  }`

// Anime e cartoni a campo vuoto in Cerca: si sfogliano per genere (i bottoni
// filtrano la lista sul posto), e gli anime hanno in più il loro angolo
// «Pervertito».
export default function SfogliaAnimazione({
  kind,
  sortBy,
  tvGenres,
  browseGenre,
  onGenre,
  filterFn,
}: {
  kind: 'anime' | 'cartoons'
  sortBy: TitleSort
  tvGenres: Genre[]
  browseGenre: number | null
  onGenre: (id: number | null) => void
  filterFn: (items: MediaItem[]) => MediaItem[]
}) {
  // Memorizzati perché BrowseList richiede solo quando cambiano davvero
  // genere o ordine.
  const animeFetcher = useCallback(
    (page: number) => getAnime(page, browseGenre ?? undefined, toBrowseSort(sortBy)),
    [browseGenre, sortBy],
  )
  const cartoonFetcher = useCallback(
    (page: number) => getCartoons(page, browseGenre ?? undefined, toBrowseSort(sortBy)),
    [browseGenre, sortBy],
  )
  const pervertitoFetcher = useCallback(
    (page: number) => getPervertitoAnime(page, toBrowseSort(sortBy)),
    [sortBy],
  )

  return (
    <div className="space-y-12">
      <div>
        <h2 className="mb-4 font-display text-xl tracking-wide text-zinc-100">
          🎭 Sfoglia per genere
        </h2>
        <div className="mb-6 flex flex-wrap gap-2">
          <button onClick={() => onGenre(null)} className={chip(browseGenre === null)}>
            Tutti
          </button>
          {tvGenres.map((g) => (
            <button key={g.id} onClick={() => onGenre(g.id)} className={chip(browseGenre === g.id)}>
              {g.name}
            </button>
          ))}
        </div>
        {kind === 'anime' ? (
          <BrowseList fetcher={animeFetcher} cacheKey={`anime:${browseGenre ?? 'all'}:${sortBy}`} filterFn={filterFn} />
        ) : (
          <BrowseList fetcher={cartoonFetcher} cacheKey={`cartoons:${browseGenre ?? 'all'}:${sortBy}`} filterFn={filterFn} />
        )}
      </div>
      {kind === 'anime' && (
        <div>
          <h2 className="mb-1 font-display text-2xl tracking-wide text-zinc-100">
            😏 Pervertito
          </h2>
          <p className="mb-4 text-sm text-zinc-500">
            Ecchi, fan-service, harem e hentai: tutto ciò che è «sus», nel suo angolo.
          </p>
          <BrowseList fetcher={pervertitoFetcher} cacheKey={`anime-pervertito:${sortBy}`} filterFn={filterFn} />
        </div>
      )}
    </div>
  )
}
