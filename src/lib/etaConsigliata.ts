// L'età per cui un titolo va bene, dalle classificazioni che TMDB raccoglie per
// paese (i divieti dei film, i bollini delle serie TV). Prima l'Italia, poi i
// paesi le cui sigle sono le più diffuse; un titolo senza nessuna
// classificazione resta senza età, e il profilo bambini non lo mostra: meglio
// un cartone che manca che un horror che passa.

export interface Classificazione {
  paese: string // ISO 3166-1, es. «IT»
  sigla: string
}

const ETA: Record<string, Record<string, number>> = {
  IT: { T: 0, '6+': 6, BA: 10, '14+': 14, VM14: 14, '18+': 18, VM18: 18 },
  US: { G: 0, 'TV-Y': 0, 'TV-G': 0, 'TV-Y7': 7, 'TV-Y7-FV': 7, PG: 8, 'TV-PG': 10, 'PG-13': 13, 'TV-14': 14, R: 17, 'TV-MA': 17, 'NC-17': 18 },
  GB: { U: 0, PG: 8, '12A': 12, '12': 12, '15': 15, '18': 18, R18: 18 },
  DE: { '0': 0, '6': 6, '12': 12, '16': 16, '18': 18 },
  FR: { U: 0, TP: 0, '10': 10, '12': 12, '16': 16, '18': 18 },
}
const PAESI = ['IT', 'US', 'GB', 'DE', 'FR']

export function etaDaClassificazioni(classificazioni: Classificazione[]): number | null {
  for (const paese of PAESI) {
    const tabella = ETA[paese]
    const eta = classificazioni.filter((c) => c.paese === paese).flatMap((c) => (c.sigla.trim() in tabella ? [tabella[c.sigla.trim()]] : []))
    // Più uscite dello stesso paese (cinema, home video): vale la più severa.
    if (eta.length > 0) return Math.max(...eta)
  }
  return null
}

// Le forme di TMDB: `release_dates` dei film, `content_ratings` delle serie.
export interface DateUscitaGrezze {
  results?: { iso_3166_1: string; release_dates?: { certification?: string }[] }[]
}
export interface BolliniGrezzi {
  results?: { iso_3166_1: string; rating?: string }[]
}

export function classificazioniDa(uscite: DateUscitaGrezze | undefined, bollini: BolliniGrezzi | undefined): Classificazione[] {
  const film = (uscite?.results ?? []).flatMap((p) => (p.release_dates ?? []).flatMap((d) => (d.certification ? [{ paese: p.iso_3166_1, sigla: d.certification }] : [])))
  const serie = (bollini?.results ?? []).flatMap((p) => (p.rating ? [{ paese: p.iso_3166_1, sigla: p.rating }] : []))
  return [...film, ...serie]
}
