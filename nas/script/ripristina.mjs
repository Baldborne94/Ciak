// Eseguire dal PC con Node e Docker locale. Non accetta indirizzi, volumi
// o container di destinazione: ogni tentativo parte in un ambiente nuovo.
import { spawnSync } from 'node:child_process'
import { setTimeout as pausa } from 'node:timers/promises'
import { leggiDump } from './backup.mjs'

const [file, opzione, ...altro] = process.argv.slice(2)
const conserva = opzione === '--conserva'
if (!file || (opzione && !conserva) || altro.length) {
  console.error('Uso: node nas/script/ripristina.mjs <copia.sql.gz> [--conserva]')
  process.exit(1)
}

const contesto = process.platform === 'win32' ? 'desktop-linux' : 'default'
function docker(args, input) {
  const r = spawnSync('docker', ['--context', contesto, ...args], {
    input, encoding: 'utf8', timeout: 300000, windowsHide: true,
  })
  // Gli errori di COPY e i log di Postgres possono riportare dati personali.
  if (r.status !== 0) throw Error('Errore Docker durante ' + args[0])
  return r.stdout.trim()
}

let id
let verificato = false
try {
  const { sql, tabelle } = leggiDump(file)
  const endpoint = docker(['context', 'inspect', contesto, '--format', '{{.Endpoints.docker.Host}}'])
  if (!/^(unix|npipe):/.test(endpoint)) throw Error('Serve Docker locale')
  // Con --conserva Postgres crea un volume anonimo nuovo. In prova i dati restano in RAM.
  const memoria = conserva ? [] : ['--tmpfs', '/var/lib/postgresql/data:rw,nosuid,nodev,noexec,size=512m']
  const creato = docker(['create', '--network', 'none', '--log-driver', 'none', '--memory', '1g',
    ...memoria, '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', '-e', 'POSTGRES_INITDB_ARGS=--no-locale --encoding=UTF8',
    'postgres:17.6-alpine', '-c', 'listen_addresses='])
  if (!/^[a-f0-9]{64}$/.test(creato)) throw Error('Container non identificato')
  id = creato
  console.log('Container isolato:', id)
  docker(['start', id])
  // Durante initdb risponde anche un server provvisorio. Attendiamo quello definitivo.
  for (let i = 0; ; i++) {
    if (i >= 90) throw Error('PostgreSQL non pronto')
    if (docker(['exec', id, 'cat', '/proc/1/comm']) === 'postgres') break
    await pausa(1000)
  }
  const psql = ['exec', '-i', id, 'psql', '-X', '-qAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1']
  docker([...psql, '-1', '-f', '-'], [
    'ALTER SCHEMA public RENAME TO predefinito;',
    ...['supabase_admin', 'supabase_auth_admin', 'anon', 'authenticated', 'service_role', 'dashboard_user']
      .map((ruolo) => 'CREATE ROLE ' + ruolo + ';'),
    sql,
  ].join('\n'))
  const controlli = [...tabelle.keys()].map((nome) => 'SELECT count(*) FROM ' + nome + ';')
  controlli.push('SELECT count(*) FROM pg_index WHERE NOT indisvalid;',
    'SELECT count(*) FROM pg_constraint WHERE NOT convalidated;',
    'SELECT max(version) FROM public.schema_version;')
  const esiti = docker(psql, controlli.join('\n')).split('\n')
  let righe = 0
  for (const attese of tabelle.values()) {
    if (esiti.shift() !== String(attese)) throw Error('Conteggio righe diverso dal dump')
    righe += attese
  }
  if (esiti.length !== 3 || esiti[0] !== '0' || esiti[1] !== '0' || !/^\d+$/.test(esiti[2])) {
    throw Error('Verifica di vincoli, indici o schema fallita')
  }
  console.log('Verificati', tabelle.size, 'tabelle,', righe, 'righe. Schema', esiti[2])
  docker(['stop', id])
  verificato = true
  if (conserva) console.log('Copia isolata conservata nel container fermo e nel suo volume.')
} catch (e) {
  console.error('Ripristino fallito:', e.code ?? e.message)
  process.exitCode = 1
} finally {
  if (id && !(verificato && conserva)) {
    try {
      docker(['rm', '-fv', id])
      console.log('Ambiente di prova rimosso.')
    } catch {
      console.error('Controllare la rimozione del container isolato', id)
      process.exitCode = 1
    }
  }
}
