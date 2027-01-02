import { it, expect, describe } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// Solo comandi finti, senza socket Docker né connessioni al NAS.
describe.skipIf(process.platform !== 'linux')('Sostituzione controllata di Ciak', () => {
  function prova(caso) {
    const dir = mkdtempSync(join(tmpdir(), 'ciak-prova-'))
    try {
      writeFileSync(join(dir, 'docker-compose.yaml'), '')
      writeFileSync(
        join(dir, 'docker'),
        `#!/bin/sh
echo "$*" >> chiamate
case "$*" in
 "ps "*) [ "$CASO" != concorrenza ] || echo ciak-aggiorna ;;
 "inspect "*) cat attiva ;;
 "image inspect "*) echo nuova ;;
 "run "*) [ "$CASO" != guasta ] || exit 1; echo 222222222222 ;;
 "compose "*" up "*)
   cat >> chiamate
   if grep -q 'image: ciak-ripristino' chiamate; then echo vecchia > attiva
   elif [ "$CASO" = avvio ]; then exit 1
   else echo nuova > attiva; fi ;;
esac
`,
        { mode: 0o700 },
      )
      writeFileSync(
        join(dir, 'curl'),
        `#!/bin/sh
if [ "$(cat attiva)" = vecchia ]; then echo '{"versione":"111111111111"}'
elif [ "$CASO" = porta ]; then exit 22
else echo '{"versione":"222222222222"}'; fi
`,
        { mode: 0o700 },
      )
      writeFileSync(join(dir, 'sleep'), '#!/bin/sh\nexit 0\n', { mode: 0o700 })
      writeFileSync(join(dir, 'attiva'), 'vecchia')
      const stato = join(dir, 'stato')
      if (caso === 'interruzione') {
        mkdirSync(stato)
        writeFileSync(join(stato, 'in-corso'), '111111111111')
        writeFileSync(join(dir, 'attiva'), 'nuova')
      }
      const r = spawnSync('bash', [resolve('nas/script/aggiorna-ciak.sh'), dir, stato], {
        cwd: dir,
        env: { PATH: dir + ':/usr/bin:/bin', CASO: caso },
        encoding: 'utf8',
        timeout: 5000,
      })
      const log = existsSync(join(dir, 'chiamate')) ? readFileSync(join(dir, 'chiamate'), 'utf8') : ''
      return {
        status: r.status,
        log,
        attiva: readFileSync(join(dir, 'attiva'), 'utf8').trim(),
        errore: r.stderr,
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  it('verifica prima la candidata e sostituisce solo ciak', () => {
    const r = prova('ok')
    expect(r.status, r.errore).toBe(0)
    expect(r.log).toContain('--network none')
    expect(r.log).toContain('--no-deps')
    expect(r.attiva).toBe('nuova')
  })
  for (const caso of ['guasta', 'concorrenza'])
    it('si ferma prima della sostituzione con ' + caso, () => {
      const r = prova(caso)
      expect(r.status).not.toBe(0)
      expect(r.log).toContain('ps ')
      expect(r.log).not.toContain(' up ')
    })
  for (const caso of ['avvio', 'porta', 'interruzione'])
    it('ripristina dopo errore di ' + caso, () => {
      const r = prova(caso)
      expect(r.status).not.toBe(0)
      expect(r.log).toContain('ciak-ripristino')
      expect(r.attiva).toBe('vecchia')
    })
})
