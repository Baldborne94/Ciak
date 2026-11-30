import { useEffect } from 'react'
import { battuteDaVtt, tracciaDaIndicizzare } from './dialoghi'
import { salvaDialoghi } from './indiceDialoghi'
import { logFailure } from './logFailure'

// Ogni film che si apre col suo sottotitolo entra nell'indice dei dialoghi
// (vedi dialoghi.ts): l'italiano se c'è, col titolo che il lettore mostra.
export function useIndiceDialoghi(fileId: string, titolo: string, tracce: { lingua: string | null; tipo?: string | null; vtt: string }[]) {
  const traccia = tracciaDaIndicizzare(tracce)
  const vtt = traccia?.vtt ?? null
  const lingua = traccia?.lingua ?? null
  useEffect(() => {
    if (!vtt) return
    const battute = battuteDaVtt(vtt)
    if (battute.length === 0) return
    salvaDialoghi({ id: fileId, titolo, lingua, battute }).catch(logFailure('Indice dei dialoghi'))
  }, [fileId, titolo, lingua, vtt])
}
