import { useEffect, useState } from 'react'
import { logFailure } from './logFailure'
import { mapLimit } from './mapLimit'
import { cacheFacts, getCachedFacts } from './titleFactsCache'
import { fetchTitleFacts } from './tmdb'
import type { Persone } from './negozio'
import type { TitleFacts, TmdbType } from './types'

// Regista e primi attori dei titoli del negozio, per gli scaffali «per
// regista» e «per attore» e per la ricerca per nome. Sono gli stessi dati
// delle Statistiche, dalla stessa cache (titleFactsCache): chi le ha già
// aperte non richiede niente, gli altri una richiesta per titolo la prima
// volta soltanto.
const CONCORRENZA = 6

const persone = (f: TitleFacts): Persone => ({ registi: f.directors, attori: f.cast, studi: f.studi, parole: f.parole, durata: f.runtime })

// `conStudi`: i titoli di cui servono anche gli studi (i film dei cofanetti
// fatti dalla cartella). `conParole`: servono le parole chiave di tutti (gli
// scaffali per sottogenere). Una voce in cache di prima che non li ha si
// richiede una volta: per gli altri basta quella che c'è.
export function usePersoneTitoli(chiavi: string[], conStudi: string[] = [], conParole = false): { persone: Map<string, Persone>; mancanti: number } {
  const [noti, setNoti] = useState<Map<string, Persone>>(new Map())
  const [mancanti, setMancanti] = useState(0)
  const elenco = chiavi.join(',')
  const elencoStudi = conStudi.join(',')
  useEffect(() => {
    const tutte = elenco ? elenco.split(',') : []
    const servonoStudi = new Set(elencoStudi ? elencoStudi.split(',') : [])
    const inCache = getCachedFacts(tutte)
    setNoti(new Map([...inCache].map(([k, f]) => [k, persone(f)])))
    const daChiedere = tutte.filter((k) => !inCache.has(k) || (servonoStudi.has(k) && !inCache.get(k)?.studi) || (conParole && !inCache.get(k)?.parole))
    setMancanti(daChiedere.length)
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
        // Un titolo che non risponde resta senza regista: non ferma gli altri.
        falliti++
        primoErrore ??= e
      }
    }).then(() => {
      // In cache anche se nel frattempo si è usciti: il lavoro fatto resta.
      cacheFacts(nuovi)
      if (falliti > 0) {
        // Una volta sola, col totale: lo scaffale «Altri registi» più pieno
        // del dovuto deve avere una spiegazione da qualche parte.
        logFailure('Registi e attori dei titoli del negozio')(
          new Error(`${falliti} titoli su ${daChiedere.length} non hanno risposto. Primo errore: ${primoErrore instanceof Error ? primoErrore.message : String(primoErrore)}`),
        )
      }
      if (!vivo) return
      setNoti((prima) => new Map([...prima, ...[...nuovi].map(([k, f]) => [k, persone(f)] as const)]))
      setMancanti(falliti)
    })
    return () => {
      vivo = false
    }
  }, [elenco, elencoStudi, conParole])
  return { persone: noti, mancanti }
}
