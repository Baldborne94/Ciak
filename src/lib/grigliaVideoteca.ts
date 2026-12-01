import { bollinoQualita, qualitaDaNome } from './qualitaVideo'
import type { Custodia } from './negozioCustodie'
import type { VoceStreaming } from './streaming'
import type { EpisodioVideoteca } from './videoteca'

// Cosa dice una locandina della videoteca: quanto se n'è visto (la barra),
// una nota sotto il titolo, la qualità. Dalla custodia (la stessa della
// Cineteca), dal punto del lettore del film e dagli episodi della serie.

export interface VoceGriglia {
  custodia: Custodia
  // Quanto se n'è visto (0–1), o null se niente da dire.
  progresso: number | null
  // Sotto il titolo: «Riprendi», «Continua S1E3», «4 film»…
  nota: string | null
  // «4K», «HD HDR»…
  qualita: string | null
}

export function vocePerGriglia(c: Custodia, { voce, episodi }: { voce?: VoceStreaming; episodi?: Pick<EpisodioVideoteca, 'visto'>[] } = {}): VoceGriglia {
  const qualita = c.tipo === 'cofanetto' ? null : bollinoQualita(qualitaDaNome(c.disco.file))
  if (c.tipo === 'film') {
    const aMeta = c.disco.stato === 'riprendi' && voce?.durata ? Math.min(1, voce.posizione / voce.durata) : null
    return { custodia: c, progresso: aMeta, nota: c.disco.stato === 'riprendi' ? 'Riprendi' : null, qualita }
  }
  // Una serie o un cofanetto: la barra dice quanti episodi (o film) sono visti.
  const visti = c.tipo === 'serie' ? (episodi ?? []).filter((e) => e.visto).length : c.dischi.filter((d) => d.stato === 'visto').length
  const totale = c.tipo === 'serie' ? (episodi?.length ?? 0) : c.dischi.length
  const progresso = totale > 0 && visti > 0 && visti < totale ? visti / totale : null
  if (c.tipo === 'serie') {
    const nota = c.disco.stato === 'visto' ? '✓ Vista' : visti > 0 || c.disco.stato === 'riprendi' ? `Continua ${c.disco.episodio ?? ''}`.trim() : `${totale} episodi`
    return { custodia: c, progresso, nota, qualita }
  }
  return { custodia: c, progresso, nota: c.disco.stato === 'riprendi' ? `Riprendi «${c.disco.titolo}»` : c.disco.stato === 'visto' ? (c.parti ? '✓ Visto' : '✓ Visti tutti') : null, qualita }
}

// Una serie riconosciuta si apre nella sua scheda, alla stagione e
// all'episodio da cui continuare: lì gli episodi hanno titoli, fotogrammi e
// la modalità senza spoiler, e quelli che sono nella videoteca partono da lì.
// La finestra della videoteca era un elenco di nomi di file (331 righe
// uguali per South Park). Una serie non riconosciuta non ha una scheda: null.
export function schedaDellaSerie(c: Pick<Custodia, 'tipo' | 'chiavi' | 'disco'>): string | null {
  const tv = c.tipo === 'serie' ? /^tv-(\d+)$/.exec(c.chiavi[0] ?? '') : null
  if (!tv) return null
  const se = /^S(\d+)E(\d+)$/i.exec(c.disco.episodio ?? '')
  return `/title/tv/${tv[1]}${se ? `?season=${Number(se[1])}&episode=${Number(se[2])}` : ''}`
}
