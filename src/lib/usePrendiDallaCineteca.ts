import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { custodiaDi, davantiA, moduloCon, type Custodia, type Pianta, type Posa } from './negozio'

// «🎞️ Prendilo dalla cineteca», dalla scheda di un titolo: la cineteca si apre
// con `?prendi=movie-348`, si va davanti allo scaffale che tiene la custodia e
// la si prende in mano. Se gli scaffali mostrano altro (una scheda sola, una
// ricerca), prima si torna a mostrare tutto: non la si troverebbe.
export function usePrendiDallaCineteca({
  custodie,
  mostrate,
  pianta,
  pronta,
  mostraTutto,
  vai,
  prendi,
}: {
  custodie: Custodia[]
  mostrate: Custodia[]
  pianta: Pianta
  // L'elenco è arrivato: prima, «non c'è» sarebbe solo «non ancora».
  pronta: boolean
  mostraTutto: () => void
  vai: (posa: Posa) => void
  prendi: (c: Custodia) => void
}): { assente: boolean } {
  const [parametri, setParametri] = useSearchParams()
  const chiave = parametri.get('prendi')
  const [assente, setAssente] = useState(false)
  const azioni = useRef({ mostraTutto, vai, prendi })
  azioni.current = { mostraTutto, vai, prendi }

  useEffect(() => {
    if (!chiave || !pronta) return
    const c = custodiaDi(custodie, chiave)
    if (c && !mostrate.some((m) => m.id === c.id)) {
      // Al giro dopo, con gli scaffali di tutto, la si trova.
      azioni.current.mostraTutto()
      return
    }
    setAssente(!c)
    if (c) {
      const modulo = moduloCon(pianta, c.id)
      if (modulo) azioni.current.vai(davantiA(modulo))
      azioni.current.prendi(c)
    }
    // Fatto una volta: tornando indietro o ricaricando non si riprende.
    setParametri({}, { replace: true })
  }, [chiave, pronta, custodie, mostrate, pianta, setParametri])

  return { assente }
}
