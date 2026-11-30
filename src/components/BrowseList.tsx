import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import MediaGrid from './MediaGrid'
import { EmptyState, ErrorState } from './States'
import { ScheletroLocandine } from './Scheletri'
import type { MediaItem } from '../lib/types'
import { getPageState, setPageState } from '../lib/pageStateCache'

interface BrowseListCache { items: MediaItem[]; page: number; totalPages: number }

// Lista paginata di anime / cartoni in Cerca. Le pagine arrivano già ordinate
// dal server e si accodano soltanto; tornando indietro la lista si ripresenta
// dalla cache della pagina, così ScrollManager ritrova la posizione.
export default function BrowseList({
  fetcher,
  cacheKey,
  filterFn,
}: {
  fetcher: (page: number) => Promise<{ items: MediaItem[]; totalPages: number }>
  cacheKey: string
  filterFn?: (items: MediaItem[]) => MediaItem[]
}) {
  const location = useLocation()
  const navType = useNavigationType()
  const fullKey = `${location.key}:${cacheKey}`
  const cached = navType === 'POP' ? getPageState<BrowseListCache>(fullKey) : undefined
  const restoredFromCache = useRef(!!cached)

  const [items, setItems] = useState<MediaItem[]>(cached?.items ?? [])
  const [page, setPage] = useState(cached?.page ?? 1)
  const [totalPages, setTotalPages] = useState(cached?.totalPages ?? 1)
  const [loading, setLoading] = useState(!cached)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (items.length === 0) return
    setPageState<BrowseListCache>(fullKey, { items, page, totalPages })
  }, [fullKey, items, page, totalPages])

  useEffect(() => {
    if (restoredFromCache.current) {
      restoredFromCache.current = false
      return
    }
    setLoading(true)
    setError(null)
    setItems([])
    setPage(1)
    fetcher(1)
      .then(({ items: it, totalPages: tp }) => {
        setItems(it)
        setTotalPages(tp)
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [fetcher])

  async function loadMore() {
    const next = page + 1
    setLoadingMore(true)
    try {
      const { items: it } = await fetcher(next)
      // De-dup safety net: TMDB's popularity/vote-based sort can still shift an
      // item across the page boundary between two nearby requests, which would
      // otherwise show the same card twice after "Carica altri".
      setItems((prev) => {
        const seen = new Set(prev.map((p) => `${p.mediaType}-${p.id}`))
        return [...prev, ...it.filter((n) => !seen.has(`${n.mediaType}-${n.id}`))]
      })
      setPage(next)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoadingMore(false)
    }
  }

  if (loading) return <ScheletroLocandine etichetta="Carico il catalogo…" />
  if (error) return <ErrorState title="Catalogo non disponibile" message={error} />
  if (items.length === 0) return <EmptyState title="Nessun titolo" message="Riprova più tardi." />

  const visible = filterFn ? filterFn(items) : items

  return (
    <>
      {visible.length === 0
        ? <EmptyState title="Nessun titolo" message="Nessun risultato con i filtri attuali." />
        : <MediaGrid items={visible} />
      }
      {page < totalPages && (
        <div className="mt-8 flex justify-center">
          <button onClick={loadMore} disabled={loadingMore} className="btn-primary">
            {loadingMore ? 'Carico…' : 'Carica altri'}
          </button>
        </div>
      )}
    </>
  )
}
