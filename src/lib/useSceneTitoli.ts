import { useEffect, useMemo, useState } from 'react'
import { getRetroCustodia } from './tmdb'
import { logFailure } from './logFailure'
import { ricordaRetro, retroLetto } from './useRetroCustodia'
import { ricordaScene, sceneRicordate, type Scena } from './sceneTitoli'

// Le scene (immagine larga, logo, voto) dei titoli chiesti: subito quelle
// ricordate sul dispositivo, poi le altre dal catalogo, poche alla volta. Chi
// non ne ha ancora una mostra la locandina: niente sagome, niente salti.

const INSIEME = 3

export function useSceneTitoli(chiavi: string[]): Map<string, Scena> {
  // L'elenco cambia identità a ogni disegno: conta cosa c'è dentro.
  const firma = [...new Set(chiavi)].sort().join(',')
  const uniche = useMemo(() => (firma ? firma.split(',') : []), [firma])
  const [scene, setScene] = useState<Map<string, Scena>>(() => sceneRicordate(uniche, Date.now()))

  useEffect(() => {
    const note = sceneRicordate(uniche, Date.now())
    setScene((prima) => new Map([...prima, ...note]))
    const mancano = uniche.filter((k) => !note.has(k))
    if (mancano.length === 0) return
    let vivo = true
    let falliti = 0
    const nuove = new Map<string, Scena>()
    const coda = [...mancano]
    const lavora = async () => {
      for (let k = coda.shift(); k !== undefined && vivo; k = coda.shift()) {
        const [tipo, id] = k.split('-')
        try {
          const retro = retroLetto(k) ?? (await getRetroCustodia(tipo as 'movie' | 'tv', Number(id)))
          ricordaRetro(k, retro)
          const scena = { immagine: retro.immagine, logo: retro.logo, voto: retro.voto }
          nuove.set(k, scena)
          const chiave = k
          if (vivo) setScene((prima) => new Map(prima).set(chiave, scena))
        } catch {
          // Si conta, e si dice una volta alla fine col totale.
          falliti += 1
        }
      }
    }
    void Promise.all(Array.from({ length: Math.min(INSIEME, coda.length) }, lavora)).then(() => {
      ricordaScene(nuove, Date.now())
      if (falliti > 0) logFailure('Scene dei titoli della vetrina')(new Error(`${falliti} titoli su ${mancano.length} senza risposta dal catalogo`))
    })
    return () => {
      vivo = false
    }
  }, [uniche])

  return scene
}
