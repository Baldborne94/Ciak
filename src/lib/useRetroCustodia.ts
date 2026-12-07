import { useEffect, useState } from 'react'
import { getRetroCustodia, type RetroCustodia } from './tmdb'
import { logFailure } from './logFailure'
import type { Custodia } from './negozio'

// Il retro della custodia, chiesto al catalogo la prima volta che la si gira
// (non per ogni custodia sullo scaffale) e poi tenuto per la visita. Un
// cofanetto non ne chiede: il suo retro è l'elenco dei film che contiene (un
// film in più parti sì: è un film, con la sua trama).

const letti = new Map<string, RetroCustodia>()

// Chi ha già chiesto il retro per un altro motivo (le scene della vetrina) lo
// lascia qui: girando la custodia non si richiede.
export function ricordaRetro(chiave: string, retro: RetroCustodia): void {
  letti.set(chiave, retro)
}
export function retroLetto(chiave: string): RetroCustodia | undefined {
  return letti.get(chiave)
}

export type StatoRetro = { stato: 'niente' } | { stato: 'leggo' } | { stato: 'pronto'; retro: RetroCustodia } | { stato: 'errore' }

export function useRetroCustodia(c: Custodia, girata: boolean): StatoRetro {
  return useRetroDi(c.tipo === 'cofanetto' && !c.parti ? undefined : c.chiavi[0], girata)
}

// Il retro di un titolo qualunque (`movie-348`): anche di un disco scelto
// dentro un cofanetto, chiesto quando lo si sceglie.
export function useRetroDi(chiave: string | undefined, attivo: boolean): StatoRetro {
  const girata = attivo
  const [stato, setStato] = useState<StatoRetro>(() => {
    const gia = chiave ? letti.get(chiave) : undefined
    return gia ? { stato: 'pronto', retro: gia } : { stato: 'niente' }
  })
  // Un altro titolo (un altro disco scelto): si riparte da ciò che si sa.
  useEffect(() => {
    const gia = chiave ? letti.get(chiave) : undefined
    setStato(gia ? { stato: 'pronto', retro: gia } : { stato: 'niente' })
  }, [chiave])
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
