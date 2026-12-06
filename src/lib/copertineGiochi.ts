import { logFailure } from './logFailure'
import { giocoDaTitolo, VERSIONE_SCELTA } from './giochi'

// Le copertine dei giochi chieste al NAS (api/copertina-gioco, SteamGridDB),
// ricordate sul dispositivo: una copia ricostruibile (`ciak:copertine-giochi`
// sta in RICOSTRUIBILI). Trovata, vale due mesi; non trovata si riprova dopo
// una settimana (un gioco appena uscito non ha ancora copertine).

// La copia porta la versione delle regole di scelta (VERSIONE_SCELTA in
// giochi.ts): quando cambiano, quelle scelte prima si buttano. v2 e v3 erano
// giochi sbagliati (Death Stranding per il 2; risposte vecchie del service
// worker), la v4 le copertine grandi prima delle piccole.
const CHIAVE = `ciak:copertine-giochi:v${VERSIONE_SCELTA}`
const VECCHIE = ['ciak:copertine-giochi', ...Array.from({ length: VERSIONE_SCELTA - 1 }, (_, i) => `ciak:copertine-giochi:v${i + 1}`)]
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
