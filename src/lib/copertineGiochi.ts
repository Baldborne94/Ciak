import { logFailure } from './logFailure'
import { giocoDaTitolo } from './giochi'

// Le copertine dei giochi chieste al NAS (api/copertina-gioco, SteamGridDB),
// ricordate sul dispositivo: una copia ricostruibile (`ciak:copertine-giochi`
// sta in RICOSTRUIBILI). Trovata, vale due mesi; non trovata si riprova dopo
// una settimana (un gioco appena uscito non ha ancora copertine).

// v2: la prima versione sceglieva a volte il gioco sbagliato (Death Stranding
// per il 2), e quelle copertine sarebbero rimaste due mesi. v3: la v2 si è
// riempita delle risposte vecchie che il service worker teneva per sé (vedi
// public/sw.js, /api), le stesse copertine sbagliate.
const CHIAVE = 'ciak:copertine-giochi:v3'
const VECCHIE = ['ciak:copertine-giochi', 'ciak:copertine-giochi:v2']
const VALE_TROVATA = 60 * 86_400_000
const VALE_MANCANTE = 7 * 86_400_000

type Ricordate = Record<string, { url: string | null; quando: number }>

function leggi(): Ricordate {
  try {
    for (const k of VECCHIE) localStorage.removeItem(k)
    return (JSON.parse(localStorage.getItem(CHIAVE) ?? '{}') as Ricordate) ?? {}
  } catch {
    // Una copia rovinata si ricostruisce chiedendo di nuovo.
    return {}
  }
}

function ricorda(nome: string, url: string | null): void {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify({ ...leggi(), [nome.toLowerCase()]: { url, quando: Date.now() } }))
  } catch (e) {
    logFailure('Copia delle copertine dei giochi')(e)
  }
}

export function copertinaRicordata(nome: string, adesso = Date.now()): string | null | undefined {
  const r = leggi()[nome.toLowerCase()]
  if (!r) return undefined
  return adesso - r.quando < (r.url ? VALE_TROVATA : VALE_MANCANTE) ? r.url : undefined
}

// Il server senza la chiave lo dice una volta per visita, e poi non si chiede più.
let nonConfigurato = false

async function chiediCopertina(nome: string): Promise<string | null> {
  const r = await fetch(`/api/copertina-gioco?nome=${encodeURIComponent(nome)}`)
  if (r.status === 503) {
    nonConfigurato = true
    return null
  }
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const { url } = (await r.json()) as { url?: string | null }
  ricorda(nome, url ?? null)
  return url ?? null
}

// Le copertine dei giochi per i video dati (id → titolo): un gioco solo una
// volta anche con più video (le parti di un walkthrough), uno alla volta.
export async function copertineGiochi(titoli: Map<string, string>): Promise<Map<string, string>> {
  const perGioco = new Map<string, string[]>()
  for (const [id, titolo] of titoli) {
    const gioco = giocoDaTitolo(titolo)
    if (gioco) perGioco.set(gioco, [...(perGioco.get(gioco) ?? []), id])
  }
  const copertine = new Map<string, string>()
  let falliti = 0
  let ultimo: unknown = null
  for (const [gioco, ids] of perGioco) {
    let url = copertinaRicordata(gioco)
    if (url === undefined && !nonConfigurato) {
      url = await chiediCopertina(gioco).catch((e: unknown) => {
        falliti++
        ultimo = e
        return null
      })
    }
    if (url) for (const id of ids) copertine.set(id, url)
  }
  if (falliti > 0) logFailure('Copertine dei giochi')(new Error(`${falliti} giochi su ${perGioco.size} senza risposta: ${String(ultimo)}`))
  return copertine
}
