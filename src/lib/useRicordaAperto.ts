import { useEffect } from 'react'
import { ricordaAperto } from './apertiDiRecente'
import type { MediaDetail } from './types'

// La scheda aperta entra fra gli «Aperti di recente» di Ctrl+K.
export function useRicordaAperto(detail: MediaDetail | null): void {
  useEffect(() => {
    if (!detail) return
    ricordaAperto({
      tipo: detail.mediaType === 'movie' ? 'movie' : 'tv',
      id: detail.id,
      titolo: detail.title,
      poster: detail.posterPath,
      anno: detail.releaseDate?.slice(0, 4) || null,
    })
  }, [detail])
}
