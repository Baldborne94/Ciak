import { useEffect, useMemo, useState } from 'react'
import { leggiStagioniInCache, stagioniSerie, type StagioneTmdb } from './stagioniTmdb'
import { logFailure } from './logFailure'

// Le stagioni (con gli episodi usciti) di tutte le serie della videoteca, per
// dire cosa manca senza dover aprire ogni serie. Dalla cache subito; le altre
// da TMDB, tre alla volta, una richiesta leggera per serie, e poi tenute una
// settimana. Un fallimento si dice una volta col totale, non per ogni serie.

const IN_PARALLELO = 3

export function useStagioniSerie(tvIds: number[]): Map<number, StagioneTmdb[]> {
  const chiave = [...new Set(tvIds)].sort((a, b) => a - b).join(',')
  const ids = useMemo(() => (chiave ? chiave.split(',').map(Number) : []), [chiave])
  const [stagioni, setStagioni] = useState<Map<number, StagioneTmdb[]>>(() => dallaCache(ids))
  useEffect(() => {
    setStagioni(dallaCache(ids))
    const daChiedere = ids.filter((id) => !leggiStagioniInCache(id))
    if (daChiedere.length === 0) return
    let vivo = true
    let falliti = 0
    let ultimo: unknown = null
    const coda = [...daChiedere]
    const lavora = async () => {
      for (let id = coda.shift(); id !== undefined && vivo; id = coda.shift()) {
        try {
          const s = await stagioniSerie(id)
          if (vivo) setStagioni((prima) => new Map(prima).set(id, s))
        } catch (e) {
          falliti++
          ultimo = e
        }
      }
    }
    void Promise.all(Array.from({ length: Math.min(IN_PARALLELO, coda.length) }, lavora)).then(() => {
      if (falliti > 0) logFailure('Episodi usciti delle serie, da TMDB')(new Error(`${falliti} serie su ${daChiedere.length}: ${String(ultimo)}`))
    })
    return () => {
      vivo = false
    }
  }, [ids])
  return stagioni
}

function dallaCache(ids: number[]): Map<number, StagioneTmdb[]> {
  const m = new Map<number, StagioneTmdb[]>()
  for (const id of ids) {
    const s = leggiStagioniInCache(id)
    if (s) m.set(id, s)
  }
  return m
}
