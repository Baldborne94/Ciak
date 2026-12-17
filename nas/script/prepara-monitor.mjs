// Per i NAS già configurati generiamo un secondo file Compose. Il progetto
// installato può avere servizi o impostazioni che non sono nel modello attuale.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const destinazione = process.argv[2]
if (!destinazione) {
  console.error('Uso: node nas/script/prepara-monitor.mjs <cartella del progetto Ciak sul NAS>')
  process.exit(1)
}
const modello = readFileSync(new URL('../docker-compose.yaml', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const servizio = modello.match(/^  monitor-backup:\n(?:    .*\n)+/m)?.[0]
if (!servizio || !servizio.includes('/backup:ro')) throw Error('Modello monitor non trovato')
const attuale = readFileSync(join(destinazione, 'docker-compose.yaml'), 'utf8')
if (!/^  ciak:\s*$/m.test(attuale) || /^  monitor-backup:|MONITORA_BACKUP:|^  stato-backup:/m.test(attuale)) {
  throw Error('Configurazione non riconosciuta o monitor già presente')
}
const aggiunta = `services:
  backup:
    entrypoint: ["bash", "/script/backup-monitorato.sh"]
  ciak:
    environment:
      MONITORA_BACKUP: "1"
    volumes:
      - stato-backup:/stato-backup:ro
${servizio}volumes:
  stato-backup:
`
// Se un file esiste, fermarsi senza toccarlo. Il Compose aggiuntivo viene
// scritto per ultimo: prima devono esserci tutti gli script.
for (const nome of ['backup.mjs', 'monitora.mjs', 'ripristina.mjs', 'backup.sh']) {
  const sorgente = Buffer.from(readFileSync(new URL(nome, import.meta.url), 'utf8').replaceAll('\r\n', '\n'))
  const percorso = join(destinazione, 'script', nome === 'backup.sh' ? 'backup-monitorato.sh' : nome)
  try {
    writeFileSync(percorso, sorgente, { flag: 'wx' })
  } catch (e) {
    if (e.code !== 'EEXIST' || !readFileSync(percorso).equals(sorgente)) throw e
  }
}
writeFileSync(join(destinazione, 'monitoraggio.yaml'), aggiunta, { flag: 'wx' })
console.log('Monitor predisposto. Il progetto attivo è rimasto invariato.')
