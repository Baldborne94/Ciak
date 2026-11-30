import { useState, type FormEvent } from 'react'
import { collegaJellyfin } from '../lib/jellyfin'
import { useAuth } from '../lib/auth'
import { logFailure } from '../lib/logFailure'
import { salvaNellAccount } from '../lib/serverCasaAccount'

// Il collegamento al server di casa (Jellyfin sul PC col disco dei film).
// Utente e password si scrivono una volta sola: Ciak tiene solo il token che
// Jellyfin gli dà, e lo salva anche nell'account, così gli altri dispositivi
// si collegano da soli (vedi serverCasaAccount.ts).

interface Props {
  onCollegato: () => void
  onAnnulla?: () => void
}

export default function CollegaJellyfin({ onCollegato, onAnnulla }: Props) {
  const [indirizzo, setIndirizzo] = useState('')
  const [utente, setUtente] = useState('')
  const [password, setPassword] = useState('')
  const [errore, setErrore] = useState<string | null>(null)
  const [invio, setInvio] = useState(false)
  const { user } = useAuth()

  async function invia(e: FormEvent) {
    e.preventDefault()
    setErrore(null)
    setInvio(true)
    try {
      const config = await collegaJellyfin(indirizzo, utente, password)
      // Nell'account in sottofondo: se non riesce, qui il collegamento vale lo stesso.
      if (user) salvaNellAccount(user.id, config).catch(logFailure('Server di casa nell’account'))
      onCollegato()
    } catch (err) {
      setErrore(err instanceof Error ? err.message : 'Collegamento non riuscito.')
    } finally {
      setInvio(false)
    }
  }

  return (
    <form onSubmit={invia} aria-label="Collega il server di casa" className="mx-auto flex max-w-sm flex-col gap-3 text-left">
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Indirizzo del server
        <input
          type="text"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          required
          value={indirizzo}
          onChange={(e) => setIndirizzo(e.target.value)}
          placeholder="https://pc-di-casa.tuarete.ts.net"
          className="input-cine w-full"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Utente di Jellyfin
        <input type="text" autoCapitalize="off" autoComplete="username" required value={utente} onChange={(e) => setUtente(e.target.value)} className="input-cine w-full" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Password
        <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-cine w-full" />
      </label>
      {errore && (
        <p role="alert" className="text-sm text-red-300">
          {errore}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={invio} className="btn-primary flex-1">
          {invio ? 'Collego…' : '🏠 Collega il server di casa'}
        </button>
        {onAnnulla && (
          <button type="button" onClick={onAnnulla} className="btn-ghost">
            Annulla
          </button>
        )}
      </div>
    </form>
  )
}
