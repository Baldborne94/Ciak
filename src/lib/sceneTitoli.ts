// La «scena» di un titolo: l'immagine larga, il logo (il titolo disegnato) e
// il voto, per le schede orizzontali della vetrina. Vengono dal catalogo con
// una richiesta a titolo (la stessa del retro della custodia): senza
// ricordarle, ogni apertura della videoteca ne farebbe una trentina. Qui la
// copia sul dispositivo, ricostruibile (sta in RICOSTRUIBILI): tre percorsi
// corti a titolo, in una chiave sola.

export interface Scena {
  immagine: string | null // percorso TMDB dello sfondo
  logo: string | null // percorso TMDB del logo
  voto: number | null
}

export const CHIAVE_SCENE = 'ciak:scene-titoli:v1'
// Un mese: TMDB aggiunge loghi e immagini ai titoli nuovi, e un «niente logo»
// di oggi non deve restare per sempre.
const DURATA_MS = 30 * 24 * 3600 * 1000
// Oltre, si riparte da capo: una difesa dalla crescita, non un limite d'uso.
const MASSIMO = 3000

// [immagine, logo, voto, quando]
type Riga = [string | null, string | null, number | null, number]
type Archivio = Pick<Storage, 'getItem' | 'setItem'>

function leggi(archivio: Archivio | null): Record<string, Riga> {
  try {
    const grezzo = archivio?.getItem(CHIAVE_SCENE)
    const letto: unknown = grezzo ? JSON.parse(grezzo) : null
    return letto && typeof letto === 'object' ? (letto as Record<string, Riga>) : {}
  } catch {
    // Archivio negato o contenuto illeggibile: si richiede al catalogo.
    return {}
  }
}

const predefinito = (): Archivio | null => (typeof localStorage === 'undefined' ? null : localStorage)

export function sceneRicordate(chiavi: string[], adesso: number, archivio: Archivio | null = predefinito()): Map<string, Scena> {
  const righe = leggi(archivio)
  const scene = new Map<string, Scena>()
  for (const k of chiavi) {
    const r = righe[k]
    if (Array.isArray(r) && r.length === 4 && adesso - r[3] < DURATA_MS) scene.set(k, { immagine: r[0], logo: r[1], voto: r[2] })
  }
  return scene
}

export function ricordaScene(nuove: Map<string, Scena>, adesso: number, archivio: Archivio | null = predefinito()): void {
  if (nuove.size === 0 || !archivio) return
  let righe = leggi(archivio)
  if (Object.keys(righe).length + nuove.size > MASSIMO) righe = {}
  for (const [k, s] of nuove) righe[k] = [s.immagine, s.logo, s.voto, adesso]
  try {
    archivio.setItem(CHIAVE_SCENE, JSON.stringify(righe))
  } catch {
    // Spazio finito: la copia è un acceleratore, le scene si richiedono.
  }
}

// La chiave TMDB della scena di una custodia: il suo titolo; di un cofanetto,
// il film che propone (non ha un'immagine sua). Una raccolta o un video non
// riconosciuti non ne hanno.
export function chiaveScena(c: { tipo: string; parti?: true; chiavi: string[]; disco: { chiave?: string } }): string | undefined {
  const chiave = c.tipo === 'cofanetto' && !c.parti ? c.disco.chiave : c.chiavi[0]
  return chiave && /^(movie|tv)-\d+$/.test(chiave) ? chiave : undefined
}
