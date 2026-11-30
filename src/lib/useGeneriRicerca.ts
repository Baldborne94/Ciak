import { useEffect, useState } from 'react'
import { logFailure } from './logFailure'
import { getGenres } from './tmdb'
import type { Genre, TmdbType } from './types'
import { isAnimazione, type Kind, type Mode } from './filtriRicerca'

// I generi della scheda Titoli di Cerca. "Sfoglia per genere" segue il Tipo:
// Serie TV → generi TV, tutto il resto (Tutti / Film) → generi dei film. Per
// anime e cartoni i generi TV senza l'Animazione (è sottintesa), e il genere
// scelto per sfogliarli.
export function useGeneriRicerca(mode: Mode, kind: Kind) {
  const isAnimationKind = isAnimazione(kind)
  const genreBrowseType: TmdbType = kind === 'tv' ? 'tv' : 'movie'

  const [genres, setGenres] = useState<Genre[]>([])
  const [tvGenres, setTvGenres] = useState<Genre[]>([])
  // null = tutti i generi.
  const [browseGenre, setBrowseGenre] = useState<number | null>(null)

  useEffect(() => {
    if (mode !== 'titles' || isAnimationKind) return
    getGenres(genreBrowseType).then(setGenres).catch(() => setGenres([]))
  }, [genreBrowseType, isAnimationKind, mode])

  useEffect(() => {
    if (!isAnimationKind || tvGenres.length > 0) return
    getGenres('tv')
      .then((gs) => setTvGenres(gs.filter((g) => g.id !== 16)))
      .catch(logFailure('generi TV non caricati'))
  }, [isAnimationKind, tvGenres.length])

  // Uscendo da anime e cartoni il genere scelto non vale più.
  useEffect(() => { if (!isAnimationKind) setBrowseGenre(null) }, [isAnimationKind])

  return { genreBrowseType, genres, tvGenres, browseGenre, setBrowseGenre }
}
