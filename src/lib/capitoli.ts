// I capitoli di un film sulla barra del tempo: tacche che si cliccano, e il
// nome del capitolo nell'anteprima. Li dà Jellyfin (`Chapters` del singolo
// elemento), letti dal file. Quando il file non ne ha, Jellyfin ne inventa uno
// ogni cinque minuti («Chapter 1», «Chapter 2»…): non dicono niente, e una
// barra piena di tacche finte è peggio di nessuna.

export interface Capitolo {
  inizio: number // secondi
  nome: string
}

interface CapitoloGrezzo {
  StartPositionTicks?: number
  Name?: string
}

// Un nome che non dice niente: solo un numero («Chapter 03», «Ch. 2»), o solo
// l'ora d'inizio, come li scrivono MakeMKV e mkvmerge («00:05:12.000»).
// Tacche così sulla barra erano stanghette senza senso.
const GENERICO = /^\s*(?:(?:chapter|capitolo|kapitel|chapitre|cap[íi]tulo|scene|scena|ch|cap)\.?\s*\d*|\d*|\d{1,2}(?::\d{2}){1,2}(?:[.,]\d+)?)\s*$/i

export function capitoliDa(grezzi: CapitoloGrezzo[] | undefined): Capitolo[] {
  const capitoli = (grezzi ?? [])
    .map((c) => ({ inizio: Math.max(0, (c.StartPositionTicks ?? 0) / 10_000_000), nome: (c.Name ?? '').trim() }))
    .sort((a, b) => a.inizio - b.inizio)
    .filter((c, i, tutti) => i === 0 || c.inizio - tutti[i - 1].inizio >= 1)
  // Solo nomi numerati: quelli inventati, o un file che non dice niente di più.
  if (capitoli.length < 2 || capitoli.every((c) => GENERICO.test(c.nome))) return []
  return capitoli.map((c, i) => ({ ...c, nome: c.nome || `Capitolo ${i + 1}` }))
}

// Il capitolo in cui cade quel secondo.
export function capitoloAl(capitoli: Capitolo[], secondi: number): Capitolo | null {
  let trovato: Capitolo | null = null
  for (const c of capitoli) if (c.inizio <= secondi) trovato = c
  return trovato
}
