// La stessa verifica gira nella build e nella candidata isolata sul NAS.
import { spawn } from 'node:child_process'
import { setTimeout as attendi } from 'node:timers/promises'

const server = spawn(process.execPath, ['dist-server/avvia.mjs'], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { PATH: process.env.PATH, NODE_ENV: 'production', PORTA: '3000' },
})
const base = 'http://127.0.0.1:3000'
async function leggi(percorso) {
  const risposta = await fetch(base + percorso, { signal: AbortSignal.timeout(2500), redirect: 'error' })
  if (!risposta.ok) throw Error('HTTP ' + risposta.status)
  return risposta
}
try {
  let errore
  for (let giro = 0; giro < 30; giro++) {
    if (server.exitCode !== null || server.signalCode) throw Error('Server terminato durante la prova')
    try {
      const { versione } = await (await leggi('/versione.json')).json()
      if (!versione || (process.argv[2] && versione !== process.argv[2].slice(0, 12)))
        throw Error('Revisione inattesa')
      const home = await (await leggi('/')).text()
      const modulo = home.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
      if (!modulo || !home.includes('id="root"')) throw Error('Pagina iniziale incompleta')
      const js = await leggi(modulo)
      if (!js.headers.get('content-type')?.includes('javascript') || !(await js.text()).length)
        throw Error('Modulo non servito')
      console.log(versione)
      errore = null
      break
    } catch (e) {
      errore = e
      await attendi(250)
    }
  }
  if (errore) throw errore
} finally {
  server.kill('SIGTERM')
}
