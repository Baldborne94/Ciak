import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { controlla } from './backup.mjs'

const file = '/stato/backup.json'
function aggiorna() {
  const stato = controlla('/backup')
  // Il server web ha accesso soltanto a questo esito, senza nomi o dati degli utenti.
  writeFileSync(file + '.tmp', JSON.stringify({ stato, controllo: Date.now() }), { mode: 0o644 })
  renameSync(file + '.tmp', file)
  console.log(new Date().toISOString(), 'Backup Ciak', stato)
}

if (process.argv[2] === '--salute') {
  const { stato, controllo } = JSON.parse(readFileSync(file, 'utf8'))
  const eta = Date.now() - controllo
  if (stato !== 'ok' || !(eta >= 0 && eta < 30 * 60000)) process.exitCode = 1
} else {
  aggiorna()
  setInterval(aggiorna, 15 * 60000)
}
