import { getStagioniUscite } from './tmdb'
import type { EpisodioVideoteca } from './videoteca'

// Quanti episodi ha davvero ogni stagione di una serie, da TMDB: la videoteca
// elenca solo i file che ci sono nella cartella, e un episodio mancante (download
// saltato, file scartato da prepara-ciak) non si vedeva. Con i conti di TMDB
// i buchi si mostrano in grigio, al loro posto.

export interface StagioneTmdb {
  stagione: number
  episodi: number
}

// Una serie in corso aggiunge episodi: la cache dura una settimana. La v1
// contava anche gli episodi annunciati e non ancora usciti: si butta.
const CHIAVE = 'ciak:stagioni-tmdb:v2'
const CHIAVE_VECCHIA = 'ciak:stagioni-tmdb:v1'
const DURATA_CACHE_MS = 7 * 24 * 60 * 60 * 1000
const MAX_SERIE = 500

type Store = Record<string, { s: StagioneTmdb[]; t: number }>

function leggiStore(): Store {
  try {
    const raw = localStorage.getItem(CHIAVE)
    const parsed = raw ? (JSON.parse(raw) as Store) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {} // storage negato o illeggibile: si chiede a TMDB
  }
}

function scriviStore(store: Store): void {
  try {
    localStorage.removeItem(CHIAVE_VECCHIA)
    localStorage.setItem(CHIAVE, JSON.stringify(store))
  } catch {
    /* quota piena o storage negato: la cache è un di più */
  }
}

export function leggiStagioniInCache(tvId: number, ora = Date.now()): StagioneTmdb[] | null {
  const voce = leggiStore()[String(tvId)]
  if (!voce || ora - voce.t > DURATA_CACHE_MS) return null
  return voce.s
}

export function salvaStagioniInCache(tvId: number, stagioni: StagioneTmdb[], ora = Date.now()): void {
  let store = leggiStore()
  if (Object.keys(store).length >= MAX_SERIE) store = {}
  store[String(tvId)] = { s: stagioni, t: ora }
  scriviStore(store)
}

// Le stagioni numerate, coi soli episodi già usciti (vedi tmdb/stagioni.ts),
// dalla cache o da TMDB.
export async function stagioniSerie(tvId: number): Promise<StagioneTmdb[]> {
  const inCache = leggiStagioniInCache(tvId)
  if (inCache) return inCache
  const stagioni = await getStagioniUscite(tvId)
  salvaStagioniInCache(tvId, stagioni)
  return stagioni
}

export interface BucoStagione {
  stagione: number
  totale: number
  nellaCartella: number
  mancanti: number[] // i numeri degli episodi che nella cartella non ci sono
}

// Per ogni stagione che TMDB conosce, quali episodi mancano nella cartella. Le
// stagioni di cui non c'è nessun file compaiono lo stesso, con tutti gli
// episodi mancanti: è così che si vede che una stagione intera non c'è.
export function episodiMancanti(
  episodi: Pick<EpisodioVideoteca, 'stagione' | 'episodio'>[],
  stagioni: StagioneTmdb[],
): BucoStagione[] {
  return stagioni
    .filter((s) => s.episodi > 0)
    .map((s) => {
      const presenti = new Set(episodi.filter((e) => e.stagione === s.stagione && e.episodio !== null).map((e) => e.episodio as number))
      const mancanti: number[] = []
      for (let n = 1; n <= s.episodi; n++) if (!presenti.has(n)) mancanti.push(n)
      return { stagione: s.stagione, totale: s.episodi, nellaCartella: presenti.size, mancanti }
    })
    .sort((a, b) => a.stagione - b.stagione)
}

export function totaleMancanti(buchi: BucoStagione[]): number {
  return buchi.reduce((n, b) => n + b.mancanti.length, 0)
}

// «manca l'ep. 5», «mancano gli ep. 5 e 9», «mancano 12 episodi».
export function descriviMancanti(mancanti: number[]): string {
  if (mancanti.length === 0) return ''
  if (mancanti.length === 1) return `manca l'ep. ${mancanti[0]}`
  if (mancanti.length <= 3) return `mancano gli ep. ${mancanti.slice(0, -1).join(', ')} e ${mancanti[mancanti.length - 1]}`
  return `mancano ${mancanti.length} episodi`
}

// Le serie della videoteca con qualcosa che manca: per chiave della serie (la
// stessa della custodia), le sole stagioni con buchi. Una stagione uscita e
// assente del tutto ci sta anche lei (nellaCartella 0). Le serie che TMDB non
// ha ancora detto restano fuori: non si sa, non «manca niente».
export function buchiDelleSerie(
  serie: { chiave: string; tmdb: string; episodi: Pick<EpisodioVideoteca, 'stagione' | 'episodio'>[] }[],
  stagioni: Map<number, StagioneTmdb[]>,
): Map<string, BucoStagione[]> {
  const buchi = new Map<string, BucoStagione[]>()
  for (const g of serie) {
    const tvId = /^tv-(\d+)$/.exec(g.tmdb)?.[1]
    const note = tvId ? stagioni.get(Number(tvId)) : undefined
    if (!note) continue
    const qui = episodiMancanti(g.episodi, note).filter((b) => b.mancanti.length > 0)
    if (qui.length > 0) buchi.set(g.chiave, qui)
  }
  return buchi
}

// Gli id TMDB delle serie riconosciute, per chiederne le stagioni.
export function idSerieTmdb(serie: { tmdb: string }[]): number[] {
  return serie.flatMap((g) => {
    const id = /^tv-(\d+)$/.exec(g.tmdb)?.[1]
    return id ? [Number(id)] : []
  })
}

