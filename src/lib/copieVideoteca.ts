import { useEffect, useState } from 'react'
import { chiaveVideoteca, chiaveVideotecaArchivio, copiaValida, type Copia } from './offlineCache'
import { logFailure } from './logFailure'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'

// Le due copie della videoteca (i file e i loro titoli) stanno in IndexedDB,
// non in localStorage. Con seimila file pesavano cinque milioni di caratteri,
// quanto tutto il localStorage del sito: la copia dei titoli non si salvava
// più e restava quella vecchia, così all'apertura l'elenco diceva «non
// riconosciuto» quasi a tutto (e la Salute contava cinquemila problemi) finché
// il NAS non rispondeva. Chi le legge lo fa senza aspettare: le copie si
// caricano una volta in memoria (caricaCopie) e da lì si leggono al volo; chi
// deve sapere quando sono arrivate usa useCopieVideoteca.

const NOME_DB = 'ciak-copie'
const STORE = 'copie'
export const EVENTO_COPIE = 'ciak:copie-videoteca'

type Dati = VideoFile | VoceStreaming
const memoria = new Map<string, Copia<Dati>>()
// L'utente le cui copie sono in memoria (null: niente ancora).
let caricateDi: string | null = null
let inCorso: Promise<void> | null = null

function db(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(NOME_DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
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

function annuncia(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_COPIE))
}

// La copia di prima stava in localStorage: la prima volta si prende da lì, e
// lì si toglie (è ciò che riempiva lo spazio, login compreso).
function daLocalStorage(chiave: string): Copia<Dati> | null {
  try {
    const grezzo = localStorage.getItem(chiave)
    if (grezzo === null) return null
    localStorage.removeItem(chiave)
    return copiaValida<Dati>(JSON.parse(grezzo))
  } catch {
    return null
  }
}

async function leggiUna(chiave: string): Promise<Copia<Dati> | null> {
  const vecchia = daLocalStorage(chiave)
  const salvata = copiaValida<Dati>(await operazione('readonly', (s) => s.get(chiave)))
  if (salvata) return salvata
  if (vecchia) await operazione('readwrite', (s) => s.put(vecchia, chiave))
  return vecchia
}

// Porta in memoria le copie dell'utente. Una volta sola: chi la chiama di
// nuovo riceve la stessa attesa.
export function caricaCopie(userId: string): Promise<void> {
  if (caricateDi === userId) return Promise.resolve()
  if (inCorso) return inCorso
  inCorso = (async () => {
    memoria.clear()
    if (typeof indexedDB === 'undefined') return
    for (const chiave of [chiaveVideoteca(userId), chiaveVideotecaArchivio(userId)]) {
      const copia = await leggiUna(chiave)
      if (copia) memoria.set(chiave, copia)
    }
  })()
    .catch(logFailure('Copia della videoteca, lettura'))
    .finally(() => {
      caricateDi = userId
      inCorso = null
      annuncia()
    })
  return inCorso
}

export function copieCaricate(userId: string | undefined): boolean {
  return !!userId && caricateDi === userId
}

export function copiaVideoteca(userId: string): Copia<VideoFile> | null {
  return (memoria.get(chiaveVideoteca(userId)) as Copia<VideoFile> | undefined) ?? null
}

export function copiaArchivio(userId: string): Copia<VoceStreaming> | null {
  return (memoria.get(chiaveVideotecaArchivio(userId)) as Copia<VoceStreaming> | undefined) ?? null
}

// Un fallimento ripetuto (lo spazio del disco finito) si dice una volta, non a
// ogni lettura della videoteca.
let segnalato = false
function salva(chiave: string, dati: Dati[]): Promise<void> {
  const copia: Copia<Dati> = { salvatoIl: new Date().toISOString(), dati }
  memoria.set(chiave, copia)
  annuncia()
  if (typeof indexedDB === 'undefined') return Promise.resolve()
  return operazione('readwrite', (s) => s.put(copia, chiave)).then(
    () => undefined,
    (e: unknown) => {
      if (segnalato) return
      segnalato = true
      logFailure('Copia della videoteca, salvataggio')(e)
    },
  )
}

export function salvaCopiaVideoteca(userId: string, video: VideoFile[]): Promise<void> {
  return salva(chiaveVideoteca(userId), video)
}

export function salvaCopiaArchivio(userId: string, voci: VoceStreaming[]): Promise<void> {
  return salva(chiaveVideotecaArchivio(userId), voci)
}

// Per i test: la memoria del modulo da capo.
export function dimenticaCopieInMemoria(): void {
  memoria.clear()
  caricateDi = null
  inCorso = null
  segnalato = false
}

// Le copie dell'utente sono in memoria? Le carica, e fa ridisegnare chi la usa
// quando arrivano o cambiano. Il numero cambia a ogni novità: va nelle
// dipendenze di chi le legge.
export function useCopieVideoteca(userId: string | undefined): { pronte: boolean; versione: number } {
  const [versione, setVersione] = useState(0)
  useEffect(() => {
    const cambiate = () => setVersione((n) => n + 1)
    window.addEventListener(EVENTO_COPIE, cambiate)
    if (userId) void caricaCopie(userId)
    return () => window.removeEventListener(EVENTO_COPIE, cambiate)
  }, [userId])
  return { pronte: copieCaricate(userId), versione }
}
