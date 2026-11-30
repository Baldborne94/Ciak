import { useCallback, useEffect, useState } from 'react'
import { esaminaCartella } from './cartellaLocale'
import { esaminaCasa } from './jellyfin'
import { conItalianoSalvato } from './sottotitoliSalvati'
import { logFailure } from './logFailure'
import type { EsameFile } from './esameFile'

// L'esame dei file per la pagina «Salute della videoteca»: la cartella del PC
// (i primi byte di ogni file, i sottotitoli accanto) e il server di casa (le
// tracce di ogni video), insieme. Uno che non risponde non nasconde l'altro:
// si dice cosa non si è potuto controllare.

export interface StatoEsame {
  esami: Map<string, EsameFile> | null
  // Cosa non si è potuto controllare, da dire in pagina.
  problemi: string[]
  inCorso: boolean
  rifai: () => void
}

export function useEsameVideoteca(attivo: boolean): StatoEsame {
  const [esami, setEsami] = useState<Map<string, EsameFile> | null>(null)
  const [problemi, setProblemi] = useState<string[]>([])
  const [inCorso, setInCorso] = useState(false)
  const [giro, setGiro] = useState(0)
  const rifai = useCallback(() => setGiro((g) => g + 1), [])

  useEffect(() => {
    if (!attivo) return
    let vivo = true
    setInCorso(true)
    void Promise.allSettled([esaminaCartella(), esaminaCasa(), conItalianoSalvato()]).then(([cartella, casa, salvati]) => {
      if (!vivo) return
      const tutti = new Map<string, EsameFile>()
      const conSalvato = salvati.status === 'fulfilled' ? salvati.value : new Set<string>()
      for (const esito of [cartella, casa]) {
        if (esito.status !== 'fulfilled') continue
        // Un sottotitolo trovato online e salvato in Ciak vale come uno accanto.
        for (const e of esito.value) tutti.set(e.id, conSalvato.has(e.id) ? { ...e, italiano: true } : e)
      }
      const no: string[] = []
      if (cartella.status === 'rejected') {
        no.push(`La cartella del PC non si è potuta controllare: ${(cartella.reason as Error)?.message ?? 'errore sconosciuto'}`)
        logFailure('Salute della videoteca: esame della cartella')(cartella.reason)
      }
      if (casa.status === 'rejected') {
        no.push(`Il server di casa non si è potuto controllare: ${(casa.reason as Error)?.message ?? 'errore sconosciuto'}`)
        logFailure('Salute della videoteca: esame del server di casa')(casa.reason)
      }
      if (salvati.status === 'rejected') logFailure('Salute della videoteca: sottotitoli salvati in Ciak')(salvati.reason)
      setEsami(tutti)
      setProblemi(no)
      setInCorso(false)
    })
    return () => {
      vivo = false
    }
  }, [attivo, giro])

  return { esami, problemi, inCorso, rifai }
}
