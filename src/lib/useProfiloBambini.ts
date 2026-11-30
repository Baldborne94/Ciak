import { useEffect, useState, useSyncExternalStore } from 'react'
import { logFailure } from './logFailure'
import { mapLimit } from './mapLimit'
import { cacheFacts, getCachedFacts } from './titleFactsCache'
import { fetchTitleFacts } from './tmdb'
import { EVENTO_PROFILO, leggiProfilo, type ProfiloBambini } from './profiloBambini'
import type { TitleFacts, TmdbType } from './types'

// Il profilo bambini attivo su questo dispositivo (vedi profiloBambini.ts),
// aggiornato quando lo si attiva o se ne esce, anche da un'altra scheda.
function iscrivi(cb: () => void): () => void {
  window.addEventListener(EVENTO_PROFILO, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENTO_PROFILO, cb)
    window.removeEventListener('storage', cb)
  }
}
let ultimo: { grezzo: string | null; profilo: ProfiloBambini | null } = { grezzo: null, profilo: null }
function istantanea(): ProfiloBambini | null {
  // Lo stesso oggetto finché non cambia: useSyncExternalStore lo confronta.
  let grezzo: string | null = null
  try {
    grezzo = localStorage.getItem('ciak:profilo-bambini')
  } catch {
    grezzo = null
  }
  if (grezzo !== ultimo.grezzo) ultimo = { grezzo, profilo: leggiProfilo() }
  return ultimo.profilo
}

export function useProfiloBambini(): ProfiloBambini | null {
  return useSyncExternalStore(iscrivi, istantanea, () => null)
}

const CONCORRENZA = 4

// L'età dei titoli della videoteca, per il filtro del profilo bambini: dalla
// cache delle Statistiche, e chiesta a TMDB per chi non ce l'ha (anche le voci
// in cache di prima, che non sapevano l'età). Solo col profilo attivo: fuori
// non serve a niente.
export function useEtaTitoli(chiavi: string[], attivo: boolean): Map<string, TitleFacts> {
  const [fatti, setFatti] = useState<Map<string, TitleFacts>>(new Map())
  const elenco = attivo ? [...new Set(chiavi)].sort().join(',') : ''
  useEffect(() => {
    const tutte = elenco ? elenco.split(',') : []
    const inCache = getCachedFacts(tutte)
    setFatti(inCache)
    const daChiedere = tutte.filter((k) => !inCache.has(k) || !('eta' in (inCache.get(k) as TitleFacts)))
    if (daChiedere.length === 0 || !navigator.onLine) return
    let vivo = true
    let falliti = 0
    let primoErrore: unknown = null
    const nuovi = new Map<string, TitleFacts>()
    void mapLimit(daChiedere, CONCORRENZA, async (chiave) => {
      const [tipo, id] = chiave.split('-')
      try {
        nuovi.set(chiave, await fetchTitleFacts(tipo as TmdbType, Number(id)))
      } catch (e) {
        falliti++
        primoErrore ??= e
      }
    }).then(() => {
      cacheFacts(nuovi)
      if (falliti > 0) logFailure('Età dei titoli per il profilo bambini')(new Error(`${falliti} titoli su ${daChiedere.length}: ${String(primoErrore)}`))
      if (vivo) setFatti((prima) => new Map([...prima, ...nuovi]))
    })
    return () => {
      vivo = false
    }
  }, [elenco])
  return fatti
}
