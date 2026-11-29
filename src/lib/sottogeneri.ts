import { subgenresFor } from './subgenres'

// Il sottogenere di un titolo nel negozio: Slasher dentro Horror, Spaghetti
// western dentro Western. TMDB non li conosce; ha le parole chiave («slasher»,
// «zombie», «spaghetti western»), e le coppie «etichetta → parole chiave» di
// subgenres.ts, le stesse del Catalogo, dicono quale sottogenere ne viene.
// Uno solo per titolo, come lo scaffale: il primo della lista curata del suo
// genere che le parole chiave nominano. Dove Ciak sbaglia o non trova niente,
// lo sceglie l'utente (sottogeneriSalvati.ts), e quello vince.

// Il sottogenere che le parole chiave di TMDB indicano dentro un genere.
export function sottogenereAutomatico(genereId: number, parole: string[] | undefined): string | null {
  if (!parole || parole.length === 0) return null
  const tutte = new Set(parole.map((p) => p.toLowerCase()))
  return subgenresFor(genereId).find((s) => s.keywords.some((k) => tutte.has(k)))?.label ?? null
}

// Quello del titolo: scelto a mano, o automatico nel suo genere principale.
export function sottogenereDi(titolo: { sottogenere?: string | null; parole?: string[] }, genereId: number | undefined): string | null {
  if (titolo.sottogenere?.trim()) return titolo.sottogenere.trim()
  return genereId === undefined ? null : sottogenereAutomatico(genereId, titolo.parole)
}

// Fra quali scegliere a mano: i sottogeneri curati dei generi del titolo,
// senza doppioni (Spionaggio sta in Azione e in Thriller).
export function proposteSottogeneri(generi: number[]): string[] {
  return [...new Set(generi.flatMap((g) => subgenresFor(g).map((s) => s.label)))]
}
