import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

// Il controllo periodico e il ripristino accettano lo stesso formato di pg_dump.
// Il limite evita che un archivio anomalo esaurisca la memoria del NAS.
export function leggiDump(file) {
  const info = lstatSync(file)
  if (!info.isFile() || info.size > 64 * 1024 ** 2) throw Error('Archivio non valido o troppo grande')
  const sql = gunzipSync(readFileSync(file), { maxOutputLength: 128 * 1024 ** 2 }).toString('utf8')
  if (!/\n-- PostgreSQL database dump complete\n--\s*(?:\\unrestrict \w+\s*)?$/.test(sql.slice(-300))) {
    throw Error('Dump incompleto')
  }
  const tabelle = new Map()
  for (const blocco of sql.matchAll(/^COPY ((?:auth|public)\.\w+) \([^\n]+\) FROM stdin;\n([\s\S]*?)^\\\.$/gm)) {
    if (tabelle.has(blocco[1])) throw Error('Tabella duplicata')
    tabelle.set(blocco[1], blocco[2].split('\n').length - 1)
  }
  if (tabelle.size !== (sql.match(/^COPY /gm) ?? []).length ||
      !tabelle.has('auth.users') || !tabelle.has('public.user_titles') || !tabelle.get('public.schema_version')) {
    throw Error('Tabelle di Ciak mancanti o incomplete')
  }
  return { sql, tabelle }
}

export function controlla(dir, ora = Date.now()) {
  try {
    const nome = readdirSync(dir).filter((n) => /^ciak-\d{4}-\d\d-\d\d\.sql\.gz$/.test(n)).sort().at(-1)
    if (!nome) return 'assente'
    const file = join(dir, nome)
    const modifica = lstatSync(file).mtimeMs
    const data = Date.parse(nome.slice(5, 15) + 'T00:00:00Z')
    if (!Number.isFinite(data) || modifica > ora + 60000 || data > ora + 2 * 3600000) return 'errore'
    leggiDump(file)
    // Il nome impedisce che una vecchia copia appena ricopiata sembri nuova.
    return ora - modifica > 86400000 || ora - data >= 2 * 86400000 ? 'vecchio' : 'ok'
  } catch (e) {
    return ['ENOENT', 'EACCES', 'EIO', 'EPERM', 'ENOTDIR'].includes(e.code) ? 'errore' : 'danneggiato'
  }
}
