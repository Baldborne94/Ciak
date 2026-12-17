import { readFile } from 'node:fs/promises'
import type { Funzione } from '../server/ciak'
import { statoBackup } from '../src/lib/statoBackup'

const stato: Funzione = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).end()
  if (process.env.MONITORA_BACKUP !== '1') return res.status(404).end()
  const authorization = req.headers.authorization
  if (typeof authorization !== 'string' || !/^Bearer \S+$/.test(authorization)) return res.status(401).end()
  try {
    const auth = process.env.SUPABASE_AUTH_URL ?? 'http://auth:9999'
    const utente = await fetch(auth + '/user', {
      headers: { authorization }, signal: AbortSignal.timeout(5000), redirect: 'error',
    })
    const dati = utente.ok ? await utente.json() as { id?: unknown } | null : null
    if (typeof dati?.id !== 'string' || !dati.id) return res.status(401).end()
    const { stato, controllo } = JSON.parse(await readFile('/stato-backup/backup.json', 'utf8'))
    const eta = Date.now() - controllo
    // Anche un ultimo esito positivo scade se il monitor si ferma.
    const recente = Number.isFinite(controllo) && eta >= 0 && eta < 30 * 60000
    return res.status(200).json({ stato: recente ? statoBackup(stato) : 'errore' })
  } catch {
    return res.status(503).json({ stato: 'errore' })
  }
}
export default stato
