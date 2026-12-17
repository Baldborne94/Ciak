import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { configurazione } from '../lib/configurazione'
import { avvisiBackup, statoBackup } from '../lib/statoBackup'

export default function BackupBanner() {
  const { session } = useAuth()
  const token = session?.access_token
  const [avviso, setAvviso] = useState('')

  useEffect(() => {
    if (!token || !configurazione.monitoraBackup) {
      setAvviso('')
      return
    }
    let attivo = true
    let inCorso = false
    const aggiorna = async () => {
      if (inCorso || document.hidden || !navigator.onLine) return
      inCorso = true
      try {
        const risposta = await fetch('/api/stato-backup', {
          headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(10000),
        })
        const stato = risposta.ok ? statoBackup((await risposta.json())?.stato) : 'errore'
        if (attivo) setAvviso(avvisiBackup[stato])
      } catch {
        if (attivo && navigator.onLine) setAvviso(avvisiBackup.errore)
      } finally {
        inCorso = false
      }
    }
    void aggiorna()
    const timer = window.setInterval(aggiorna, 5 * 60000)
    document.addEventListener('visibilitychange', aggiorna)
    window.addEventListener('online', aggiorna)
    return () => {
      attivo = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', aggiorna)
      window.removeEventListener('online', aggiorna)
    }
  }, [token])

  if (!token || !avviso) return null
  return (
    <div role="status" className="border-b border-amber-500/40 bg-amber-500/10">
      <p className="container-cine py-3 text-sm text-amber-200">
        <strong>Backup NAS.</strong> {avviso}
      </p>
    </div>
  )
}
