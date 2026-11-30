import { useEffect } from 'react'
import { useAuth } from '../lib/auth'
import { logFailure } from '../lib/logFailure'
import { adottaDallAccount } from '../lib/serverCasaAccount'

// Entrati in Ciak su un dispositivo senza il server di casa, lo si prende
// dall'account (vedi serverCasaAccount.ts): collegato una volta, vale ovunque.
// Qui, nel Layout, e non nella videoteca: anche il lettore aperto da un
// collegamento o la pagina dei dialoghi ne hanno bisogno.
export default function RicordaServerCasa() {
  const { user } = useAuth()
  useEffect(() => {
    if (!user || (typeof navigator !== 'undefined' && navigator.onLine === false)) return
    adottaDallAccount(user.id).catch(logFailure('Server di casa dall’account'))
  }, [user])
  return null
}
