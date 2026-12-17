import { afterEach, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { controlla, leggiDump } from './script/backup.mjs'

const ora = Date.parse('2026-12-17T10:00:00Z')
const sql = ['auth.users', 'public.schema_version', 'public.user_titles'].map(
  (nome) => `COPY ${nome} (id) FROM stdin;\n1\n\\.\n`,
).join('') + '-- PostgreSQL database dump complete\n--\n'
let dir
function cartella() {
  dir = mkdtempSync(join(tmpdir(), 'ciak-test-'))
  return dir
}
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
  dir = undefined
})
function scrivi(dati, quando = ora, nome = 'ciak-2026-12-17.sql.gz') {
  const file = join(dir, nome)
  writeFileSync(file, dati)
  utimesSync(file, quando / 1000, quando / 1000)
  return file
}

it('ignora le copie in scrittura e distingue la cartella assente', () => {
  cartella()
  scrivi(gzipSync(sql), ora, 'ciak-2026-12-17.sql.gz.tmp')
  expect(controlla(dir, ora)).toBe('assente')
  expect(controlla(join(dir, 'inesistente'), ora)).toBe('errore')
})
it('controlla data del nome e ora di modifica anche se una vecchia copia viene ricopiata', () => {
  cartella()
  scrivi(gzipSync(sql), ora, 'ciak-2026-12-15.sql.gz')
  expect(controlla(dir, ora)).toBe('vecchio')
  const file = scrivi(gzipSync(sql))
  expect(controlla(dir, ora)).toBe('ok')
  expect(controlla(dir, ora + 86400001)).toBe('vecchio')
  expect(leggiDump(file).tabelle.size).toBe(3)
})
it.each([Buffer.from('guasto'), gzipSync(sql).subarray(0, -4), gzipSync(sql.split('--')[0]),
  gzipSync(sql.replace('auth.users', 'public.altro')), gzipSync(sql.replace('\\.\n', ''))])(
  'rifiuta il dump danneggiato o incompleto anche con una copia valida precedente %#', (dati) => {
    cartella()
    scrivi(gzipSync(sql), ora, 'ciak-2026-12-16.sql.gz')
    const file = scrivi(dati)
    expect(controlla(dir, ora)).toBe('danneggiato')
    expect(() => leggiDump(file)).toThrow()
  },
)
it.skipIf(process.platform === 'win32')('non segue collegamenti simbolici', () => {
  cartella()
  symlinkSync(scrivi(gzipSync(sql), ora, 'altro'), join(dir, 'ciak-2026-12-17.sql.gz'))
  expect(controlla(dir, ora)).not.toBe('ok')
})

it('prepara il monitor senza sostituire i servizi o gli script installati', () => {
  cartella()
  mkdirSync(join(dir, 'script'))
  const compose = 'services:\n  ciak:\n    image: ciak\n  migra:\n    image: migra\n'
  scrivi(compose, ora, 'docker-compose.yaml')
  scrivi('originale', ora, 'script/backup.sh')
  const prepara = () => spawnSync(process.execPath, [fileURLToPath(new URL('./script/prepara-monitor.mjs', import.meta.url)), dir])
  expect(prepara().status).toBe(0)
  expect(readFileSync(join(dir, 'docker-compose.yaml'), 'utf8')).toBe(compose)
  expect(readFileSync(join(dir, 'script/backup.sh'), 'utf8')).toBe('originale')
  const yaml = readFileSync(join(dir, 'monitoraggio.yaml'), 'utf8')
  expect(yaml).toContain('network_mode: none')
  expect(yaml).toContain('./dati/backup:/backup:ro')
  expect(yaml).not.toContain('migra')
  scrivi('personalizzato', ora, 'monitoraggio.yaml')
  expect(prepara().status).not.toBe(0)
  expect(readFileSync(join(dir, 'monitoraggio.yaml'), 'utf8')).toBe('personalizzato')
})
