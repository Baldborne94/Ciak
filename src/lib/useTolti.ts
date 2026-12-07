import { useCallback, useEffect } from 'react'
import { useAuth } from './auth'
import { logFailure } from './logFailure'
import { usePersistedState } from './usePersistedState'
import { CHIAVE_TOLTI, daMandare, togli, unisciTolti, type Tolti } from './continuaAGuardare'
import { leggiToltiAccount, salvaToltiAccount } from './toltiAccount'
import type { Custodia } from './negozioCustodie'

// I titoli tolti da «Continua a guardare», uguali su ogni dispositivo: subito
// quelli del dispositivo (anche senza rete), poi quelli dell'account messi
// insieme, e ciò che solo il dispositivo sapeva mandato all'account. Un ✕
// vale qui e subito, e si manda all'account; se l'account non risponde (o il
// database è indietro di uno schema) resta almeno qui, e lo si dice nel diario.
export function useTolti(): [Tolti, (c: Pick<Custodia, 'id' | 'inCorso'>) => void] {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [tolti, setTolti] = usePersistedState<Tolti>(CHIAVE_TOLTI, {})

  useEffect(() => {
    if (!userId) return
    let vivo = true
    leggiToltiAccount(userId)
      .then((account) => {
        if (!vivo) return
        setTolti((locali) => {
          const mancano = daMandare(locali, account)
          if (Object.keys(mancano).length > 0) salvaToltiAccount(userId, mancano).catch(logFailure('«Continua a guardare»: tolti del dispositivo verso l’account'))
          return unisciTolti(locali, account)
        })
      })
      .catch(logFailure('«Continua a guardare»: tolti dell’account'))
    return () => {
      vivo = false
    }
  }, [userId, setTolti])

  const toglie = useCallback(
    (c: Pick<Custodia, 'id' | 'inCorso'>) => {
      setTolti((t) => togli(t, c))
      if (userId) salvaToltiAccount(userId, { [c.id]: c.inCorso ?? '' }).catch(logFailure('«Continua a guardare»: titolo tolto, verso l’account'))
    },
    [userId, setTolti],
  )
  return [tolti, toglie]
}
