import type { Posa } from './negozio'

// Come si entra e si esce dalla cineteca. La videoteca ha due viste, l'elenco
// e la cineteca: si riapre quella usata l'ultima volta (localStorage, è una
// scelta di chi guarda). E chi prende un disco dalla cineteca, finito il film,
// ci torna davanti allo scaffale da cui l'aveva preso, con la stessa ricerca
// (sessionStorage: vale per questa visita, non per sempre).

export type VistaVideoteca = 'elenco' | 'cineteca'

const CHIAVE_VISTA = 'ciak:videoteca-vista'
const CHIAVE_RITORNO = 'ciak:cineteca-ritorno'

export function leggiVistaVideoteca(): VistaVideoteca {
  try {
    return localStorage.getItem(CHIAVE_VISTA) === 'cineteca' ? 'cineteca' : 'elenco'
  } catch {
    return 'elenco'
  }
}

export function salvaVistaVideoteca(vista: VistaVideoteca): void {
  try {
    localStorage.setItem(CHIAVE_VISTA, vista)
  } catch {
    /* storage negato: la prossima volta si riparte dall'elenco */
  }
}

export interface Ritorno {
  // Dove si era quando si è preso il disco; null se non si sa (meno
  // animazioni: si va dritti al film), e allora si torna all'ingresso.
  posa: Posa | null
  cerca: string
}

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function salvaRitorno(r: Ritorno): void {
  try {
    sessionStorage.setItem(CHIAVE_RITORNO, JSON.stringify(r))
  } catch {
    /* storage negato: dopo il film si torna all'elenco */
  }
}

export function leggiRitorno(): Ritorno | null {
  try {
    const grezzo = sessionStorage.getItem(CHIAVE_RITORNO)
    if (grezzo === null) return null
    const r = JSON.parse(grezzo) as { posa?: Partial<Posa> | null; cerca?: unknown }
    const p = r.posa
    const posa = p && numero(p.x) && numero(p.z) && numero(p.direzione) && numero(p.inclinazione) ? { x: p.x, z: p.z, direzione: p.direzione, inclinazione: p.inclinazione } : null
    return { posa, cerca: typeof r.cerca === 'string' ? r.cerca : '' }
  } catch {
    return null
  }
}

export function haRitorno(): boolean {
  return leggiRitorno() !== null
}

export function dimenticaRitorno(): void {
  try {
    sessionStorage.removeItem(CHIAVE_RITORNO)
  } catch {
    /* niente da dimenticare */
  }
}
