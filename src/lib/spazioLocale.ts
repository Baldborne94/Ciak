// Il posto in localStorage, che il browser tiene a circa 5 MB per sito. Ciak
// ci mette parecchie copie che sa rifare da sé (l'archivio per quando manca la
// rete, registi e parole chiave dei titoli, le stagioni, i premi…), e quando
// lo spazio finisce il primo a non trovarlo era il login: la sessione restava
// in memoria e al primo ricaricamento si era di nuovo fuori, senza un errore
// né un motivo. Qui chi scrive qualcosa che conta (la sessione) si fa posto
// togliendo ciò che si ricostruisce, mai le scelte dell'utente.

// Le copie che si rifanno da sole alla prossima lettura dalla rete.
export const RICOSTRUIBILI = [
  'ciak:offline:',
  'ciak:title-facts:',
  'ciak:stagioni-tmdb:',
  'ciak:sigle-online:',
  'ciak:saga-order:',
  'ciak:riassunto:',
  'ciak:copertine-giochi',
  'ciak:scene-titoli:',
  'ciak:riprendi:',
  'ciak:drive-presenti',
  'ciak-premi-',
  'ciak-saga-dei-film',
]

// I rimasugli: chiavi di versioni passate, che nessuno legge più. Del
// riconoscimento conta solo la versione più alta presente (le altre sono di
// regole vecchie), dei titoli originali solo la v3.
function rimasugli(chiavi: string[]): Set<string> {
  const versione = (k: string) => Number(/^ciak:riconoscimento-v(\d+):/.exec(k)?.[1] ?? NaN)
  const ultima = Math.max(...chiavi.map(versione).filter(Number.isFinite))
  return new Set(chiavi.filter((k) => versione(k) < ultima || /^ciak:titolo-originale-v[12]:/.test(k)))
}

export function eSpazioFinito(e: unknown): boolean {
  if (!(e instanceof DOMException) && !(e instanceof Error)) return false
  const nome = (e as { name?: string }).name
  return nome === 'QuotaExceededError' || nome === 'NS_ERROR_DOM_QUOTA_REACHED' || (e as { code?: number }).code === 22
}

// Scrive, e se lo spazio è finito toglie prima i rimasugli, poi le copie
// ricostruibili dalla più pesante, finché la scrittura riesce. Torna le chiavi
// tolte. Se non basta, rilancia l'errore: la scelta dell'utente non si tocca.
export function scriviFacendoPosto(storage: Storage, chiave: string, valore: string): string[] {
  try {
    storage.setItem(chiave, valore)
    return []
  } catch (e) {
    if (!eSpazioFinito(e)) throw e
    const tutte = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => k !== null && k !== chiave)
    const vecchie = rimasugli(tutte)
    const peso = (k: string) => (storage.getItem(k) ?? '').length
    const copie = tutte.filter((k) => !vecchie.has(k) && RICOSTRUIBILI.some((p) => k.startsWith(p))).sort((a, b) => peso(b) - peso(a))
    const tolte: string[] = []
    for (const k of [...vecchie, ...copie]) {
      storage.removeItem(k)
      tolte.push(k)
      try {
        storage.setItem(chiave, valore)
        return tolte
      } catch (ancora) {
        if (!eSpazioFinito(ancora)) throw ancora
      }
    }
    throw e
  }
}
