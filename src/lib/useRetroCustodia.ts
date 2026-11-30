import { useEffect, useState } from 'react'
import { getRetroCustodia, type RetroCustodia } from './tmdb'
import { logFailure } from './logFailure'
import type { Custodia } from './negozio'

// Il retro della custodia, chiesto al catalogo la prima volta che la si gira
// (non per ogni custodia sullo scaffale) e poi tenuto per la visita. Un
// cofanetto non ne chiede: il suo retro è l'elenco dei film che contiene.

const letti = new Map<string, RetroCustodia>()

export type StatoRetro = { stato: 'niente' } | { stato: 'leggo' } | { stato: 'pronto'; retro: RetroCustodia } | { stato: 'errore' }

export function useRetroCustodia(c: Custodia, girata: boolean): StatoRetro {
  const chiave = c.tipo === 'cofanetto' ? undefined : c.chiavi[0]
  const [stato, setStato] = useState<StatoRetro>(() => {
    const gia = chiave ? letti.get(chiave) : undefined
    return gia ? { stato: 'pronto', retro: gia } : { stato: 'niente' }
  })
  useEffect(() => {
    if (!girata || !chiave || letti.has(chiave)) return
    const [tipo, id] = chiave.split('-')
    if ((tipo !== 'movie' && tipo !== 'tv') || !Number(id)) return
    let vivo = true
    setStato({ stato: 'leggo' })
    getRetroCustodia(tipo, Number(id))
      .then((retro) => {
        letti.set(chiave, retro)
        if (vivo) setStato({ stato: 'pronto', retro })
      })
      .catch((e: unknown) => {
        logFailure('Retro della custodia')(e)
        if (vivo) setStato({ stato: 'errore' })
      })
    return () => {
      vivo = false
    }
  }, [girata, chiave])
  return stato
}
