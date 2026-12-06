import { useEffect, useMemo, useState } from 'react'
import { logFailure } from './logFailure'
import { miniatureAccanto } from './cartellaLocale'
import { copertineJellyfin, eJellyfin } from './jellyfin'
import { eYoutube } from './youtube'
import type { VideoFile } from './fileVideo'

// Le copertine della sezione YouTube: dalla cartella collegata la miniatura
// accanto a ogni video, come indirizzo da mostrare (vedi miniatureAccanto); dal
// server di casa l'immagine che Jellyfin ha (vedi copertineJellyfin). Si
// cercano quando cambiano i video di YouTube, non a ogni lettura.
export function useMiniatureYoutube(video: VideoFile[]): Map<string, string> {
  const tubo = video.filter(eYoutube).map((v) => v.id)
  const locali = tubo
    .filter((id) => id.startsWith('loc-'))
    .sort()
    .join('\n')
  const diCasa = tubo
    .filter(eJellyfin)
    .sort()
    .join('\n')
  const [dallaCartella, setDallaCartella] = useState<Map<string, string>>(new Map())
  const [dalServer, setDalServer] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    if (!locali) return
    let vivo = true
    const fatti: string[] = []
    miniatureAccanto(locali.split('\n'))
      .then((trovate) => {
        if (!vivo) return
        const url = new Map([...trovate].map(([id, file]) => [id, URL.createObjectURL(file)]))
        fatti.push(...url.values())
        setDallaCartella(url)
      })
      .catch(logFailure('Miniature dei video di YouTube'))
    return () => {
      vivo = false
      for (const u of fatti) URL.revokeObjectURL(u)
    }
  }, [locali])
  useEffect(() => {
    if (!diCasa) return
    let vivo = true
    copertineJellyfin(diCasa.split('\n'))
      .then((trovate) => vivo && setDalServer(trovate))
      .catch(logFailure('Copertine dei video di YouTube dal server di casa'))
    return () => {
      vivo = false
    }
  }, [diCasa])
  return useMemo(() => new Map([...dalServer, ...dallaCartella]), [dalServer, dallaCartella])
}
