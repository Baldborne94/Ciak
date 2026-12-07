// «Converti in 4K»: quando il browser non legge il video del server di casa
// (vedi codecBrowser.ts) Jellyfin lo converte, e Ciak chiede al più 1080p,
// perché convertire un 4K con la sola CPU del NAS non teneva il passo. Con
// l'accelerazione hardware accesa in Jellyfin (Intel QuickSync) il NAS ce la
// fa: chi ce l'ha accende questa scelta dalle Impostazioni, e il 4K resta 4K.
//
// È una scelta del dispositivo (un televisore la vuole, un telefono no), non
// una copia ricostruibile: non va fra i RICOSTRUIBILI di spazioLocale.ts.
// Spenta di partenza: accesa senza accelerazione, il film si ferma a caricare.
export const CHIAVE_CONVERSIONE_4K = 'ciak:conversione-4k'

// La scrive `usePersistedState` (JSON). Senza localStorage, o con un valore
// che non si legge, vale spenta: è il comportamento di sempre.
export function leggiConversione4k(): boolean {
  try {
    return JSON.parse(localStorage.getItem(CHIAVE_CONVERSIONE_4K) ?? 'false') === true
  } catch {
    // Non è un guasto da diario: senza la scelta si converte a 1080p, come sempre.
    return false
  }
}
