export const CHIAVE_AMBILIGHT = 'ciak:ambilight-lettore'

// Il lettore legge soltanto. La preferenza si cambia dalle Impostazioni.
export function leggiAmbilight(): boolean {
  try {
    return localStorage.getItem(CHIAVE_AMBILIGHT) === 'true'
  } catch {
    return false
  }
}
