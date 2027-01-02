import { useEffect, useMemo, useState } from 'react'
import { raccolteUtente } from '../lists'
import { logFailure } from '../logFailure'
import { getCachedYears } from '../releaseYearCache'
import { cacheGeneri, cacheSaghe } from '../searchTitleCache'
import { getTitleGenres, getTitleSagas } from '../tmdb'
import type { Raccolta } from '../raccolte'
import type { FilmCorsia } from './catalogo'
import { cofanetti } from './cofanetti'

export function useCofanetti(film: FilmCorsia[], utente?: string, negozio = false) {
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
    const generi = negozio ? cacheGeneri.leggi(chiavi) : null
    const completi = new Set(film.filter((f) => f.dati?.genres.length).map((f) => f.chiave))
    const daCompletare = generi
      ? chiavi.filter((k) => cache.has(k) && !generi.has(k) && !completi.has(k))
      : []
    if (!mancanti.length && !daCompletare.length) return
    let vivo = true
    const ref = (k: string) => ({ mediaType: 'movie' as const, tmdbId: Number(k.slice(6)) })
    async function carica() {
      const { saghe, falliti } = await getTitleSagas(mancanti.map(ref), negozio)
      if (!vivo) return
      const extra = daCompletare.length ? await getTitleGenres(daCompletare.map(ref)) : null
      const errori = falliti + (extra?.falliti ?? 0)
      if (errori) logFailure('Saghe e reparti in corsia')(new Error(errori + ' film senza dati'))
      if (vivo && (negozio || [...saghe.values()].some(Boolean))) aggiorna((v) => v + 1)
    }
    void carica().catch(logFailure('Saghe in corsia'))
    return () => {
      vivo = false
    }
  }, [chiavi, film, negozio])
  const dati = useMemo(
    () => ({
      saghe: cacheSaghe.leggi(chiavi),
      anni: getCachedYears(chiavi),
      generi: negozio ? cacheGeneri.leggi(chiavi) : null,
      versione,
    }),
    [chiavi, versione, negozio],
  )
  return useMemo(() => {
    const copie = dati.generi ? film.map((f) => ({ ...f, generi: dati.generi?.get(f.chiave ?? '') })) : film
    return cofanetti(copie, dati.saghe, liste, dati.anni)
  }, [film, dati, liste])
}
