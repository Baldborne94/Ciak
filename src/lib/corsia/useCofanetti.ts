import { useEffect, useMemo, useState } from 'react'
import { raccolteUtente } from '../lists'
import { logFailure } from '../logFailure'
import { getCachedYears } from '../releaseYearCache'
import { cacheSaghe } from '../searchTitleCache'
import { getTitleSagas } from '../tmdb'
import type { Raccolta } from '../raccolte'
import type { FilmCorsia } from './catalogo'
import { cofanetti } from './cofanetti'

export function useCofanetti(film: FilmCorsia[], utente?: string) {
  const [liste, imposta] = useState<Raccolta[]>([])
  const [versione, aggiorna] = useState(0)
  useEffect(() => {
    if (!utente) return
    let vivo = true
    raccolteUtente(utente).then((l) => {
      if (vivo && l.some((r) => r.comeSaga)) imposta(l)
    }, logFailure('Saghe personali in corsia'))
    return () => {
      vivo = false
    }
  }, [utente])
  const chiavi = useMemo(
    () => [...new Set(film.flatMap((f) => (f.chiave?.startsWith('movie-') ? [f.chiave] : [])))],
    [film],
  )
  useEffect(() => {
    if (!navigator.onLine || !chiavi.length) return
    const cache = cacheSaghe.leggi(chiavi)
    const mancanti = chiavi.filter((k) => !cache.has(k))
    if (!mancanti.length) return
    let vivo = true
    getTitleSagas(mancanti.map((k) => ({ mediaType: 'movie', tmdbId: Number(k.slice(6)) }))).then(
      ({ saghe, falliti }) => {
        if (falliti) logFailure('Saghe in corsia')(new Error(falliti + ' film senza dati'))
        if (vivo && [...saghe.values()].some(Boolean)) aggiorna((v) => v + 1)
      },
      logFailure('Saghe in corsia'),
    )
    return () => {
      vivo = false
    }
  }, [chiavi])
  const dati = useMemo(
    () => ({ saghe: cacheSaghe.leggi(chiavi), anni: getCachedYears(chiavi), versione }),
    [chiavi, versione],
  )
  return useMemo(() => cofanetti(film, dati.saghe, liste, dati.anni), [film, dati, liste])
}
