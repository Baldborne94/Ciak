import type { VoceDialoghi } from './dialoghi'

// L'indice dei dialoghi sul dispositivo, in IndexedDB: i sottotitoli di un
// film sono centinaia di righe, e localStorage (vedi spazioLocale.ts) non ha
// posto. Si ricostruisce da sé guardando i film o rileggendo la cartella:
// perderlo non perde niente dell'utente.

const NOME_DB = 'ciak-dialoghi'
const STORE = 'film'

function db(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(NOME_DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
    r.onsuccess = () => ok(r.result)
    r.onerror = () => ko(r.error)
  })
}

async function operazione<T>(modo: IDBTransactionMode, fai: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  try {
    return await new Promise<T>((ok, ko) => {
      const r = fai(d.transaction(STORE, modo).objectStore(STORE))
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ko(r.error)
    })
  } finally {
    d.close()
  }
}

export function salvaDialoghi(voce: VoceDialoghi): Promise<IDBValidKey> {
  return operazione('readwrite', (s) => s.put(voce))
}

export function tuttiIDialoghi(): Promise<VoceDialoghi[]> {
  return operazione('readonly', (s) => s.getAll() as IDBRequest<VoceDialoghi[]>)
}

export function idIndicizzati(): Promise<string[]> {
  return operazione('readonly', (s) => s.getAllKeys() as IDBRequest<string[]>)
}
