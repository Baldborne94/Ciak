import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './auth'
import { logFailure } from './logFailure'
import { clearCustomTrailer, getCustomTrailer, setCustomTrailer } from './customTrailers'
import type { TmdbType } from './types'

// Il trailer scelto a mano per un titolo (vince su quello di TMDB, che a
// volte è sbagliato). Sta qui e non nella sezione del trailer perché lo usano
// in due: la sezione, dove lo si cambia, e il trailer in sottofondo della
// testata, che deve suonare lo stesso video.
export interface TrailerScelto {
  scelto: string | null
  salva: (chiave: string) => Promise<void>
  ripristina: () => Promise<void>
}

export function useTrailerScelto(tmdbId: number | null, mediaType: TmdbType | null): TrailerScelto {
  const { user } = useAuth()
  const [scelto, setScelto] = useState<string | null>(null)
  useEffect(() => {
    setScelto(null)
    if (!user || !tmdbId || !mediaType) return
    let annullata = false
    getCustomTrailer(user.id, tmdbId, mediaType)
      .then((k) => {
        if (!annullata) setScelto(k)
      })
      .catch(logFailure('trailer personalizzato non caricato'))
    return () => {
      annullata = true
    }
  }, [user, tmdbId, mediaType])

  const salva = useCallback(
    async (chiave: string) => {
      if (!user || !tmdbId || !mediaType) return
      await setCustomTrailer(user.id, tmdbId, mediaType, chiave)
      setScelto(chiave)
    },
    [user, tmdbId, mediaType],
  )
  const ripristina = useCallback(async () => {
    if (!user || !tmdbId || !mediaType) return
    await clearCustomTrailer(user.id, tmdbId, mediaType)
    setScelto(null)
  }, [user, tmdbId, mediaType])

  return { scelto, salva, ripristina }
}
