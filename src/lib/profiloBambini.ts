import type { TitleFacts } from './types'

// Il profilo bambini: su questo dispositivo (il tablet dei bambini) Ciak mostra
// solo la videoteca, e della videoteca solo i titoli adatti all'età scelta
// (vedi etaConsigliata.ts). Si esce col PIN scelto attivandolo. È una scelta
// del dispositivo, non dell'account: sul PC di casa resta tutto com'è.
//
// Il PIN non è una cassaforte (sta nel browser, e chi sa aprire gli strumenti
// per sviluppatori lo toglie): è la serratura di una porta di casa, che basta a
// un bambino. Si tiene la sua impronta, non le cifre.

export const CHIAVE_PROFILO = 'ciak:profilo-bambini'
export const EVENTO_PROFILO = 'ciak:profilo-bambini'
export const ETA_SCELTE = [6, 10, 14] as const

export interface ProfiloBambini {
  eta: number
  impronta: string // SHA-256 del PIN, in esadecimale
}

export function leggiProfilo(): ProfiloBambini | null {
  try {
    const grezzo = JSON.parse(localStorage.getItem(CHIAVE_PROFILO) ?? 'null') as Partial<ProfiloBambini> | null
    return grezzo && typeof grezzo.eta === 'number' && typeof grezzo.impronta === 'string' ? { eta: grezzo.eta, impronta: grezzo.impronta } : null
  } catch {
    return null
  }
}

function scrivi(p: ProfiloBambini | null): void {
  try {
    if (p) localStorage.setItem(CHIAVE_PROFILO, JSON.stringify(p))
    else localStorage.removeItem(CHIAVE_PROFILO)
  } finally {
    window.dispatchEvent(new Event(EVENTO_PROFILO))
  }
}

export async function improntaPin(pin: string): Promise<string> {
  const byte = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ciak-bambini:${pin}`))
  return [...new Uint8Array(byte)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const pinValido = (pin: string) => /^\d{4}$/.test(pin)

export async function attivaProfilo(eta: number, pin: string): Promise<void> {
  if (!pinValido(pin)) throw new Error('Il PIN è di quattro cifre.')
  scrivi({ eta, impronta: await improntaPin(pin) })
}

// Esce dal profilo se il PIN è giusto; torna se è uscito.
export async function esciDalProfilo(pin: string): Promise<boolean> {
  const p = leggiProfilo()
  if (!p) return true
  if ((await improntaPin(pin)) !== p.impronta) return false
  scrivi(null)
  return true
}

// Un titolo si vede se TMDB gli dà un'età e questa sta nel limite. Senza età
// (non classificato, o i fatti non ancora letti) no.
export function adatto(fatti: Pick<TitleFacts, 'eta'> | undefined, etaMassima: number): boolean {
  return fatti?.eta != null && fatti.eta <= etaMassima
}

// Le pagine che un bambino può aprire: la videoteca, la Cineteca, il lettore.
export function paginaPermessa(percorso: string): boolean {
  return percorso === '/streaming' || percorso === '/streaming/cineteca' || /^\/streaming\/(loc-|jf-)[^/]+$/.test(percorso)
}
