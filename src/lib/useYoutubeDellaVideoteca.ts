import { useMemo } from 'react'
import { copiaVideoteca, useCopieVideoteca } from './copieVideoteca'
import { eYoutube, titoloYoutube } from './youtube'
import { useMiniatureYoutube } from './useMiniatureYoutube'
import { raggruppaYoutube } from './saghe'
import type { FilmInCoda } from './maratona'
import type { VideoFile } from './fileVideo'

export interface VideoYoutube {
  titolo: string
  copertina: string | null
  // I video della sua cartella, in ordine (vedi raggruppaYoutube): ripreso
  // dalla Sala, a video finito parte il prossimo come nella videoteca.
  coda?: FilmInCoda[]
}

// I video della sezione YouTube, per le pagine che non leggono la videoteca
// (la Sala): dalla copia dell'ultima lettura, senza toccare cartella né server.
// Le copertine dei giochi e del server di casa; non quelle della cartella, che
// vorrebbero il permesso sul disco, chiesto fuori dalla videoteca a ogni visita.
export function useYoutubeDellaVideoteca(userId: string | undefined): Map<string, VideoYoutube> {
  const { versione } = useCopieVideoteca(userId)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `versione` cambia quando arriva la copia
  const video = useMemo(() => (userId ? (copiaVideoteca(userId)?.dati ?? []).filter(eYoutube) : []), [userId, versione])
  const copertine = useMiniatureYoutube(video, false)
  const code = useMemo(() => {
    const perId = new Map(video.map((v) => [v.id, v]))
    const code = new Map<string, FilmInCoda[]>()
    for (const g of raggruppaYoutube(video.map((v) => ({ id: v.id, cartella: v.cartella, file: v.name }))).saghe) {
      const coda = g.ids.map((id) => ({ id, titolo: titoloYoutube((perId.get(id) as VideoFile).name), file: (perId.get(id) as VideoFile).name }))
      for (const id of g.ids) code.set(id, coda)
    }
    return code
  }, [video])
  return useMemo(
    () => new Map(video.map((v) => [v.id, { titolo: titoloYoutube(v.name), copertina: copertine.get(v.id) ?? null, ...(code.has(v.id) ? { coda: code.get(v.id) } : {}) }])),
    [video, copertine, code],
  )
}
