import { useMemo } from 'react'
import { chiaveVideoteca, leggiCopia } from './offlineCache'
import { eJellyfin } from './jellyfin'
import { eYoutube, titoloYoutube } from './youtube'
import { useMiniatureYoutube } from './useMiniatureYoutube'
import type { VideoFile } from './fileVideo'

export interface VideoYoutube {
  titolo: string
  copertina: string | null
}

// I video della sezione YouTube, per le pagine che non leggono la videoteca
// (la Sala): dalla copia dell'ultima lettura, senza toccare cartella né server.
// Le copertine solo dal server di casa: quelle della cartella vorrebbero il
// permesso sul disco, che fuori dalla videoteca si chiederebbe a ogni visita.
export function useYoutubeDellaVideoteca(userId: string | undefined): Map<string, VideoYoutube> {
  const video = useMemo(() => (userId ? (leggiCopia<VideoFile>(chiaveVideoteca(userId))?.dati ?? []).filter(eYoutube) : []), [userId])
  const diCasa = useMemo(() => video.filter((v) => eJellyfin(v.id)), [video])
  const copertine = useMiniatureYoutube(diCasa)
  return useMemo(() => new Map(video.map((v) => [v.id, { titolo: titoloYoutube(v.name), copertina: copertine.get(v.id) ?? null }])), [video, copertine])
}
