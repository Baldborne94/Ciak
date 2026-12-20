import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tempiFile, type IndiceFile } from '../src/lib/tempiFile'

function hash(testo: string) {
  return createHash('sha256').update(testo).digest('hex')
}

// La firma lega le correzioni a una precisa versione del risultato grezzo.
// Un file sostituito o rianalizzato non eredita la correzione precedente.
export async function leggiTempi(dir: string, nome: string, registra: (msg: string, e: unknown) => void) {
  const chiave = hash(nome.normalize()) + '.json'
  const raw = await readFile(resolve(dir, chiave), 'utf8')
  const dati: IndiceFile = JSON.parse(raw)
  const { durata, inizio, finale, fonti } = dati
  const base = { durata, inizio, finale, fonti }
  try {
    const verifica = JSON.parse(await readFile(resolve(dir, 'verifiche', chiave), 'utf8'))
    if (verifica.firma !== hash(raw)) return base
    const copia = { ...base }
    for (const campo of ['inizio', 'finale'] as const) {
      const cambio = verifica.modifiche?.[campo]
      if (!cambio || !['capitolo', 'audio incrociato'].includes(cambio.fonte)) continue
      const validi = tempiFile(durata, [], { ...base, [campo]: cambio.valore })
      if (!validi[campo]) continue
      if (campo === 'inizio') copia.inizio = validi.inizio
      else copia.finale = validi.finale
      copia.fonti = { inizio: null, finale: null, ...copia.fonti, [campo]: cambio.fonte }
    }
    return copia
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') registra('Verifica tempi episodio', e)
    return base
  }
}

// Il rapporto non rivela i nomi delle librerie di altri profili.
export async function statoSigle(dir: string, nomi: string[]) {
  const { dettagli, ...stato } = JSON.parse(await readFile(resolve(dir, 'verifiche', 'stato.json'), 'utf8'))
  const richiesti = new Map(nomi.map((nome,i) => [hash(nome.normalize()), i]))
  return { ...stato, dettagli: dettagli.flatMap(({ id, ...riga }: { id: string }) =>
    richiesti.has(id) ? [{ ...riga, indice: richiesti.get(id) }] : []) }
}
