import type { DiaryEntry, TitleFacts } from './types'

// Il tuo anno, per tutto l'archivio: non solo la videoteca (vedi
// annoVideoteca.ts) ma ogni visione segnata nel diario, anche al cinema o da
// un'altra parte, e ogni episodio spuntato. Registi, attori, generi e durate
// vengono dai fatti dei titoli già in cache (quelli delle Statistiche): un
// titolo che le Statistiche non hanno ancora letto conta nei numeri, non nei
// nomi.

export interface EpisodioVisto {
  tv: number
  quando: string // ISO
}

export interface Riga {
  titolo: string
  poster: string | null
}

export interface RiepilogoArchivio {
  anno: number
  visioni: number // del diario, rivisti compresi
  film: number // titoli diversi
  serie: number
  episodi: number
  ore: number
  regista: { nome: string; titoli: number } | null
  attore: { nome: string; titoli: number } | null
  genere: { nome: string; titoli: number } | null
  votoMedio: number | null
  capolavori: Riga[] // il voto più alto dell'anno
  rivisti: number // titoli visti quest'anno e già visti prima (o più volte quest'anno)
  mese: { mese: number; visioni: number } | null
  primo: (Riga & { data: string }) | null
  ultimo: (Riga & { data: string }) | null
  locandine: Riga[]
}

export const MAX_LOCANDINE = 18
export const MAX_CAPOLAVORI = 6

const tipo = (m: string) => (m === 'movie' ? 'movie' : 'tv')
const chiave = (d: Pick<DiaryEntry, 'media_type' | 'tmdb_id'>) => `${tipo(d.media_type)}-${d.tmdb_id}`
const annoDi = (data: string) => Number(data.slice(0, 4))
const riga = (d: DiaryEntry): Riga => ({ titolo: d.title, poster: d.poster_path })

export function anniConVisioni(diario: Pick<DiaryEntry, 'watched_on'>[], episodi: EpisodioVisto[]): number[] {
  const anni = [...diario.map((d) => annoDi(d.watched_on)), ...episodi.map((e) => new Date(e.quando).getFullYear())]
  return [...new Set(anni.filter((a) => Number.isFinite(a) && a > 1900))].sort((a, b) => b - a)
}

// Il più frequente fra i titoli: chi compare in più titoli diversi.
function piuFrequente(chiavi: string[], di: (k: string) => string[]): { nome: string; titoli: number } | null {
  const conta = new Map<string, number>()
  for (const k of chiavi) for (const nome of new Set(di(k))) conta.set(nome, (conta.get(nome) ?? 0) + 1)
  const [migliore] = [...conta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'it'))
  // Uno solo non fa una tendenza: con un titolo a testa non c'è un preferito.
  return migliore && migliore[1] > 1 ? { nome: migliore[0], titoli: migliore[1] } : null
}

export function riepilogoArchivio(diario: DiaryEntry[], episodi: EpisodioVisto[], anno: number, fatti: Map<string, TitleFacts> = new Map()): RiepilogoArchivio {
  const dellAnno = diario.filter((d) => annoDi(d.watched_on) === anno).sort((a, b) => a.watched_on.localeCompare(b.watched_on) || a.created_at.localeCompare(b.created_at))
  const episodiAnno = episodi.filter((e) => new Date(e.quando).getFullYear() === anno)
  const titoli = new Map<string, DiaryEntry>()
  for (const d of dellAnno) if (!titoli.has(chiave(d))) titoli.set(chiave(d), d)
  const chiavi = [...titoli.keys()]

  // Le ore: ogni visione di un film per la sua durata, ogni episodio per la
  // durata di un episodio della sua serie. Una serie segnata nel diario senza
  // episodi spuntati non si sa quanto è durata: non si inventa.
  let minuti = 0
  for (const d of dellAnno) if (tipo(d.media_type) === 'movie') minuti += fatti.get(chiave(d))?.runtime ?? 0
  for (const e of episodiAnno) minuti += fatti.get(`tv-${e.tv}`)?.runtime ?? 0

  const visteVolte = new Map<string, number>()
  for (const d of diario) if (annoDi(d.watched_on) <= anno) visteVolte.set(chiave(d), (visteVolte.get(chiave(d)) ?? 0) + 1)
  const rivisti = chiavi.filter((k) => (visteVolte.get(k) ?? 0) > 1).length

  const votate = dellAnno.filter((d) => d.rating != null) as (DiaryEntry & { rating: number })[]
  const votoMedio = votate.length ? Math.round((votate.reduce((s, d) => s + d.rating, 0) / votate.length) * 10) / 10 : null
  const massimo = Math.max(0, ...votate.map((d) => d.rating))
  const capolavori: Riga[] = []
  for (const d of votate) {
    if (d.rating !== massimo || massimo < 4 || capolavori.some((c) => c.titolo === d.title)) continue
    if (capolavori.length < MAX_CAPOLAVORI) capolavori.push(riga(d))
  }

  const perMese = new Map<number, number>()
  for (const d of dellAnno) {
    const m = Number(d.watched_on.slice(5, 7)) - 1
    perMese.set(m, (perMese.get(m) ?? 0) + 1)
  }
  const [meseTop] = [...perMese.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])

  const primo = dellAnno[0]
  const ultimo = dellAnno[dellAnno.length - 1]
  return {
    anno,
    visioni: dellAnno.length,
    film: chiavi.filter((k) => k.startsWith('movie-')).length,
    serie: new Set([...chiavi.filter((k) => k.startsWith('tv-')), ...episodiAnno.map((e) => `tv-${e.tv}`)]).size,
    episodi: episodiAnno.length,
    ore: Math.round(minuti / 60),
    regista: piuFrequente(chiavi, (k) => fatti.get(k)?.directors ?? []),
    attore: piuFrequente(chiavi, (k) => (fatti.get(k)?.cast ?? []).slice(0, 3)),
    genere: piuFrequente(chiavi, (k) => fatti.get(k)?.genres ?? []),
    votoMedio,
    capolavori,
    rivisti,
    mese: meseTop ? { mese: meseTop[0], visioni: meseTop[1] } : null,
    primo: primo ? { ...riga(primo), data: primo.watched_on.slice(0, 10) } : null,
    ultimo: ultimo && ultimo !== primo ? { ...riga(ultimo), data: ultimo.watched_on.slice(0, 10) } : null,
    locandine: [...titoli.values()].filter((d) => d.poster_path).slice(0, MAX_LOCANDINE).map(riga),
  }
}
