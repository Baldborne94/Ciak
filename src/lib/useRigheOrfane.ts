import { useCallback, useEffect, useMemo, useState } from 'react'
import { logFailure } from './logFailure'
import { elencaFilmOffline } from './filmOffline'
import { dimenticaRighe, type VoceStreaming } from './streaming'
import { salvaCopiaArchivio } from './copieVideoteca'
import { dimenticaVideoteca } from './useVideoteca'
import { righeOrfane, type LetturaVideoteca } from './righeOrfane'

// Le righe di user_streaming dei file che non ci sono più, e il modo di
// dimenticarle (la Salute della videoteca, «Righe di file spariti»). null
// finché la videoteca non è stata letta per intero: prima non si sa.
export function useRigheOrfane(
  userId: string | undefined,
  archivio: Map<string, VoceStreaming>,
  setArchivio: (a: Map<string, VoceStreaming>) => void,
  lettura: LetturaVideoteca | null,
) {
  // I video salvati in Ciak su questo dispositivo: tutti, anche quelli a metà
  // salvataggio, perché si guardano senza l'originale.
  const [salvati, setSalvati] = useState<Set<string> | null>(null)
  useEffect(() => {
    let vivo = true
    elencaFilmOffline()
      .then((f) => vivo && setSalvati(new Set(f.map((x) => x.id))))
      .catch((e: unknown) => {
        logFailure('Video salvati in Ciak, per le righe da dimenticare')(e)
        // Senza sapere quali sono salvati, meglio non proporre niente.
        if (vivo) setSalvati(null)
      })
    return () => {
      vivo = false
    }
  }, [])

  const orfane = useMemo(() => (lettura && salvati ? righeOrfane(archivio.values(), lettura, salvati) : null), [archivio, lettura, salvati])

  const [dimenticando, setDimenticando] = useState(false)
  const dimentica = useCallback(async () => {
    if (!userId || !orfane || orfane.length === 0) return
    setDimenticando(true)
    try {
      const via = new Set(orfane.map((v) => v.drive_file_id))
      await dimenticaRighe(userId, [...via])
      const resto = new Map([...archivio].filter(([id]) => !via.has(id)))
      setArchivio(resto)
      void salvaCopiaArchivio(userId, [...resto.values()])
      dimenticaVideoteca()
    } finally {
      setDimenticando(false)
    }
  }, [userId, orfane, archivio, setArchivio])

  return { orfane, dimentica, dimenticando }
}
