import type { Custodia } from './negozioCustodie'

// La Cineteca addobbata per la stagione, come i videonoleggi di una volta: a
// ottobre lo scaffale degli horror in vetrina e le luci arancio e viola, a
// dicembre i film di Natale e le luci rosse e verdi. Solo coi titoli che ci
// sono davvero: senza almeno due, niente addobbi (un espositore con un film
// solo sembra dimenticato).

export interface Stagione {
  id: 'halloween' | 'natale'
  titolo: string
  motto: string
  // I due colori dei neon della sala.
  neon: [string, string]
}

const HALLOWEEN: Stagione = { id: 'halloween', titolo: '🎃 Notte di Halloween', motto: 'Dolcetto o scherzetto? Scegli tu', neon: ['rgb(249 115 22)', 'rgb(168 85 247)'] }
const NATALE: Stagione = { id: 'natale', titolo: '🎄 Film di Natale', motto: 'Coperta, cioccolata calda e uno di questi', neon: ['rgb(239 68 68)', 'rgb(34 197 94)'] }

// Il giorno (AAAA-MM-GG) dice la stagione: Halloween dal primo ottobre ai
// morti, Natale dal primo dicembre all'Epifania.
export function stagioneDi(giorno: string): Stagione | null {
  const md = giorno.slice(5, 10)
  if (md >= '10-01' && md <= '11-02') return HALLOWEEN
  if (md >= '12-01' || md <= '01-06') return NATALE
  return null
}

// Le parole chiave di TMDB che dicono la stagione, oltre ai generi: il filtro
// dei fatti dei titoli (vedi tmdb/detail.ts) le tiene, come quelle dei
// sottogeneri.
export const PAROLE_STAGIONI: ReadonlySet<string> = new Set(['halloween', 'christmas', 'christmas eve', 'santa claus'])

const HORROR = 27 // il genere di TMDB

export function diStagione(c: Pick<Custodia, 'generi' | 'parole'>, s: Stagione): boolean {
  const parole = c.parole ?? []
  if (s.id === 'halloween') return c.generi.includes(HORROR) || parole.includes('halloween')
  return parole.some((p) => p === 'christmas' || p === 'christmas eve' || p === 'santa claus')
}

export const MIN_STAGIONE = 2

// Gli addobbi si possono spegnere dalle Impostazioni: è una scelta di chi usa
// il dispositivo (non una copia ricostruibile), accesa di partenza.
export const CHIAVE_ADDOBBI = 'ciak:addobbi-stagione'
