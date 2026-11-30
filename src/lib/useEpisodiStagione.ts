import { useEffect, useState } from 'react'
import { getSeason } from './tmdb'
import { logFailure } from './logFailure'
import type { Episode } from './types'

// Gli episodi di una stagione, per il libretto del suo disco nella Cineteca
// (StagioneScelta): chiesti a TMDB quando si sceglie il disco, non per ogni
// serie sullo scaffale, e tenuti per la visita.

const letti = new Map<string, Episode[]>()

export type StatoEpisodi = { stato: 'niente' } | { stato: 'leggo' } | { stato: 'pronto'; episodi: Episode[] } | { stato: 'errore' }

export function useEpisodiStagione(tvId: number | null, stagione: number | null | undefined, attivo: boolean): StatoEpisodi {
  const chiave = tvId && stagione !== null && stagione !== undefined ? `${tvId}-${stagione}` : null
  const [stato, setStato] = useState<StatoEpisodi>(() => (chiave && letti.has(chiave) ? { stato: 'pronto', episodi: letti.get(chiave) as Episode[] } : { stato: 'niente' }))
  useEffect(() => {
    if (!chiave) {
      setStato({ stato: 'niente' })
      return
    }
    const gia = letti.get(chiave)
    if (gia) {
      setStato({ stato: 'pronto', episodi: gia })
      return
    }
    if (!attivo) return
    let vivo = true
    setStato({ stato: 'leggo' })
    const [id, n] = chiave.split('-').map(Number)
    getSeason(id, n)
      .then((episodi) => {
        letti.set(chiave, episodi)
        if (vivo) setStato({ stato: 'pronto', episodi })
      })
      .catch((e: unknown) => {
        logFailure('Episodi della stagione per la custodia')(e)
        if (vivo) setStato({ stato: 'errore' })
      })
    return () => {
      vivo = false
    }
  }, [chiave, attivo])
  return stato
}
