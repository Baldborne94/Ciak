import { passaIFiltri, type FiltriDiario, type VoceFiltrabile } from './diaryFilters'
import type { DiaryEntry, UserTitle } from './types'

// La timeline del diario come logica pura: dalle voci del diario e dalle righe
// della collezione, ciò che la pagina mostra. Le regole di riconciliazione fra
// le due fonti (quale voto, quale data, chi è «senza data») sono la parte
// delicata: qui si provano senza montare la pagina.

export function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

// `watched_at` è un timestamp (timestamptz): lo riportiamo alla data locale
// YYYY-MM-DD così i titoli segnati "Visto" si allineano al giorno del diario.
export function localDay(iso: string): string {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Voce unificata della timeline: o una visione datata del diario, o un titolo
// segnato "Visto" (che porta con sé la data in `watched_at`). Così un film appena
// segnato compare in cima, sotto la sua data, invece di finire in un blocco a parte.
export type TimelineItem =
  | { kind: 'diary'; date: string; entry: DiaryEntry }
  | { kind: 'watched'; date: string; record: UserTitle }

export function itemKey(it: TimelineItem): string {
  return it.kind === 'diary' ? `d:${it.entry.id}` : `w:${it.record.id}`
}
export function itemTmdbKey(it: TimelineItem): string {
  return it.kind === 'diary'
    ? `${it.entry.tmdb_id}:${it.entry.media_type}`
    : `${it.record.tmdb_id}:${it.record.media_type}`
}
// Il voto da mostrare, riconciliando le due fonti: se questa visione non ha
// stelle ma il titolo è votato nella sua scheda, mostriamo quel voto invece di
// stelle vuote — le due pagine devono raccontare la stessa storia.
export function itemRating(it: TimelineItem, ratingByTitle?: Map<string, number>): number | null {
  const own = it.kind === 'diary' ? it.entry.rating : it.record.personal_rating
  return own ?? ratingByTitle?.get(itemTmdbKey(it)) ?? null
}
function itemHaystack(it: TimelineItem): string {
  return it.kind === 'diary'
    ? `${it.entry.title} ${it.entry.note ?? ''}`.toLowerCase()
    : it.record.title.toLowerCase()
}

export interface Diario {
  // I titoli segnati "Visto": alimentano la timeline come prima.
  watched: UserTitle[]
  // Voti e stato "visto" per titolo, chiave "tmdbId:mediaType". Sono il ponte fra
  // la scheda del titolo e il diario: qui la pagina legge ciò che l'altra ha salvato.
  ratingByTitle: Map<string, number>
  watchedKeys: Set<string>
  // Quante voci ha ogni opera nel diario: > 1 significa rivisioni.
  viewingsByTitle: Record<string, number>
  timeline: TimelineItem[]
  // Titoli "Visto" privi di data: nessun giorno a cui agganciarli.
  watchedUndated: UserTitle[]
  // Anni disponibili per il filtro, dal più recente.
  years: string[]
  // Ogni voce ridotta alla forma che i filtri sanno leggere.
  voci: Map<TimelineItem, VoceFiltrabile>
}

// `titles` sono tutte le righe di user_titles, non solo i "Visto": servono
// anche i voti dei titoli con altro stato, così una visione senza stelle può
// mostrare il voto che l'utente ha dato nella scheda.
export function componiDiario(entries: DiaryEntry[], titles: UserTitle[]): Diario {
  const watched = titles.filter((t) => t.status === 'watched')

  const ratingByTitle = new Map<string, number>()
  for (const t of titles) {
    if (t.personal_rating != null) ratingByTitle.set(`${t.tmdb_id}:${t.media_type}`, t.personal_rating)
  }
  const watchedKeys = new Set(watched.map((w) => `${w.tmdb_id}:${w.media_type}`))

  // Calcolato sul diario completo (non sui filtri) così il conteggio resta corretto.
  const viewingsByTitle = entries.reduce<Record<string, number>>((acc, e) => {
    const k = `${e.tmdb_id}:${e.media_type}`
    acc[k] = (acc[k] ?? 0) + 1
    return acc
  }, {})

  // Titoli segnati "Visto" senza una voce nel diario. Quelli con una data
  // (`watched_at`) entrano nella timeline datata; quelli senza restano in un
  // blocco "senza data" a parte (dati vecchi, prima che la data venisse salvata).
  const inDiary = new Set(entries.map((e) => `${e.tmdb_id}:${e.media_type}`))
  const watchedNotInDiary = watched.filter((w) => !inDiary.has(`${w.tmdb_id}:${w.media_type}`))

  // Timeline unificata: visioni del diario + titoli "Visto" datati, tutti con
  // una data così compaiono nel punto giusto (in cima, se appena segnati).
  const fromDiary: TimelineItem[] = entries.map((e) => ({ kind: 'diary', date: e.watched_on, entry: e }))
  const fromWatched: TimelineItem[] = watchedNotInDiary
    .filter((w) => w.watched_at)
    .map((w) => ({ kind: 'watched', date: localDay(w.watched_at as string), record: w }))
  const timeline = [...fromDiary, ...fromWatched]

  const watchedUndated = watchedNotInDiary.filter((w) => !w.watched_at)

  const years = [...new Set(timeline.map((it) => it.date.slice(0, 4)))].sort((a, b) => b.localeCompare(a))

  // I generi di un titolo stanno in user_titles, non nella voce di diario:
  // si recuperano dalla riga corrispondente (chiave composta tipo+id, perché
  // un film e una serie possono avere lo stesso numero).
  const generiPerTitolo = new Map<string, number[]>()
  for (const t of titles) generiPerTitolo.set(`${t.tmdb_id}:${t.media_type}`, t.genre_ids ?? [])

  const voci = new Map<TimelineItem, VoceFiltrabile>()
  for (const it of timeline) {
    voci.set(it, {
      mediaType: it.kind === 'diary' ? it.entry.media_type : it.record.media_type,
      genreIds: generiPerTitolo.get(itemTmdbKey(it)) ?? [],
      testo: itemHaystack(it),
      anno: it.date.slice(0, 4),
      voto: itemRating(it, ratingByTitle),
      haNota: it.kind === 'diary' ? Boolean(it.entry.note?.trim()) : false,
    })
  }

  return { watched, ratingByTitle, watchedKeys, viewingsByTitle, timeline, watchedUndated, years, voci }
}

// Le voci che passano i filtri, raggruppate per giorno, coi giorni dal più recente.
export function giorniFiltrati(
  diario: Pick<Diario, 'timeline' | 'voci'>,
  filtri: FiltriDiario,
): { groups: Record<string, TimelineItem[]>; dates: string[] } {
  const groups: Record<string, TimelineItem[]> = {}
  for (const it of diario.timeline) {
    if (passaIFiltri(diario.voci.get(it) as VoceFiltrabile, filtri)) (groups[it.date] ??= []).push(it)
  }
  return { groups, dates: Object.keys(groups).sort((a, b) => b.localeCompare(a)) }
}

// I "Visto" senza data passano dagli stessi filtri della timeline, così
// «Horror» o «Solo film» valgono anche lì invece di lasciare un blocco che
// ignora le tue scelte. `anno` resta l'eccezione dichiarata: questi titoli un
// anno non ce l'hanno, quindi scegliendone uno spariscono tutti.
export function senzaDataFiltrati(watchedUndated: UserTitle[], filtri: FiltriDiario): UserTitle[] {
  if (filtri.anno !== 'all') return []
  return watchedUndated.filter((w) =>
    passaIFiltri(
      {
        mediaType: w.media_type,
        genreIds: w.genre_ids ?? [],
        testo: w.title.toLowerCase(),
        anno: '',
        voto: w.personal_rating,
        haNota: Boolean(w.notes?.trim()),
      },
      { ...filtri, anno: 'all' },
    ),
  )
}
