import { useEffect, useState } from 'react'
import { logFailure } from './logFailure'
import { miniatureAccanto } from './cartellaLocale'
import { eYoutube } from './youtube'
import type { VideoFile } from './fileVideo'

// Le copertine della sezione YouTube: la miniatura accanto a ogni video della
// cartella collegata, come indirizzo da mostrare (vedi miniatureAccanto). Si
// cercano quando cambiano i video di YouTube, non a ogni lettura.
export function useMiniatureYoutube(video: VideoFile[]): Map<string, string> {
  const ids = video
    .filter((v) => eYoutube(v) && v.id.startsWith('loc-'))
    .map((v) => v.id)
    .sort()
    .join('\n')
  const [miniature, setMiniature] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    if (!ids) return
    let vivo = true
    const fatti: string[] = []
    miniatureAccanto(ids.split('\n'))
      .then((trovate) => {
        if (!vivo) return
        const url = new Map([...trovate].map(([id, file]) => [id, URL.createObjectURL(file)]))
        fatti.push(...url.values())
        setMiniature(url)
      })
      .catch(logFailure('Miniature dei video di YouTube'))
    return () => {
      vivo = false
      for (const u of fatti) URL.revokeObjectURL(u)
    }
  }, [ids])
  return miniature
}
