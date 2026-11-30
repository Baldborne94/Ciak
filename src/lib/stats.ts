import { supabase } from './supabase'
import { fetchAllRows } from './paged'
import { computeWatchRhythm, type WatchRhythm } from './watchRhythm'
import { mapLimit } from './mapLimit'
import { cacheFacts, factsKey, getCachedFacts } from './titleFactsCache'
import { fetchTitleFacts } from './tmdb'
import { logFailure } from './logFailure'
import { calcolaStatsTempo, giornoLocale, type DatiTempo, type StatsTempo } from './statsTempo'
import type { TitleFacts, TmdbType } from './types'

// Statistiche cinefile: aggregano ciò che hai guardato (user_titles "watched" +
// user_diary) arricchendolo con i dettagli TMDB (durata, anno, generi, regista,
// cast). I conteggi grezzi vengono dal DB; il resto dai dettagli, che mettiamo
// in cache in memoria per non rifare le chiamate ad ogni apertura della pagina.

function client() {
  if (!supabase) {
    throw new Error('Supabase non è configurato. Imposta le chiavi nel file .env.')
  }
  return supabase
}

export interface CountItem {
  name: string
  count: number
}

export interface DecadeBucket {
  decade: number // es. 1990
  count: number
}

export interface YearInFilm {
  year: number
  count: number
  avgRating: number | null
  movies: number
  series: number
  anime: number
  cartoni: number
  fiveStars: number // quanti capolavori personali (voto pieno) quell'anno
}

export interface CinemaStats {
  totalTitles: number
  movies: number
  series: number // serie TV dal vero: anime e cartoni stanno a parte
  anime: number
  cartoni: number
  filmHours: number // ore stimate dai film
  seriesHours: number // ore stimate dagli episodi segnati × durata episodio
  ratedCount: number
  avgRating: number | null
  ratingHistogram: { half: number; count: number }[] // 0.5 → 5
  topGenres: CountItem[]
  topDirectors: CountItem[]
  topActors: CountItem[]
  decades: DecadeBucket[]
  yearsInFilm: YearInFilm[]
  rhythm: WatchRhythm // quando guardi: mesi, anno su anno, giorni di fila
  tempo: StatsTempo // giorni di fila, confronto con l'anno prima, scoperte, generi in salita
  enrichedCount: number // quanti titoli sono stati arricchiti via TMDB
  cappedAt: number | null // se abbiamo limitato i titoli arricchiti
}

interface WatchedRef {
  tmdbId: number
  type: TmdbType
  // Il tipo salvato in Ciak (movie, tv, anime, cartoon): `type` è quello di TMDB.
  ciak: string
  title: string
  rating: number | null
  // anno di visione (dal diario) se disponibile, per "il tuo anno in film"
  watchedYear: number | null
}

// Tetto di sicurezza sui titoli da analizzare. Non è più il collo di bottiglia
// di prima (era 200): con la lettura leggera e la cache, una collezione normale
// ci sta dentro tutta.
const ENRICH_CAP = 3000

// Film, serie, anime o cartone. Un anime o un cartone salvato dal catalogo ha
// `media_type` «tv» (lo dice TMDB): lo si riconosce come nelle card, dal
// genere Animazione e dalla lingua originale (giapponese: anime). Finché la
// lingua non si sa (voce in cache di prima) una serie resta serie.
export type TipoStatistiche = 'film' | 'serie' | 'anime' | 'cartoni'
export function tipoStatistiche(ciak: string, f: TitleFacts | undefined): TipoStatistiche {
  if (ciak === 'movie') return 'film'
  if (ciak === 'anime') return 'anime'
  if (ciak === 'cartoon') return 'cartoni'
  if (!f?.genres.includes('Animazione') || f.lingua === undefined) return 'serie'
  return f.lingua === 'ja' ? 'anime' : 'cartoni'
}

// Una serie animata in cache senza la lingua è di prima che la si salvasse:
// si richiede, una volta, per saperne il tipo.
export function daRileggere(type: TmdbType, f: TitleFacts): boolean {
  return type === 'tv' && f.lingua === undefined && f.genres.includes('Animazione')
}

function toTmdbType(media: string): TmdbType {
  return media === 'movie' ? 'movie' : 'tv'
}

// Dodici richieste per volta: senza tetto seicento titoli ne aprirebbero
// seicento insieme, ma sei erano troppo prudenti e rendevano la prima analisi
// interminabile. TMDB regge comodamente questo ritmo.
const CONCORRENZA = 12

export async function computeStats(
  userId: string,
  onPartial?: (stats: CinemaStats, progress: StatsProgress) => void,
  // Iniettabile per i test: «quest'anno» e «ultimamente» dipendono da oggi.
  oggi = new Date(),
): Promise<CinemaStats> {
  const db = client()

  // Paginate: PostgREST taglia ogni risposta a max_rows (1000) senza dirlo, e
  // qui i totali DEVONO essere esatti — una pagina di statistiche che
  // sottostima in silenzio è peggio di una che non c'è.
  const [titles, diary, episodes] = await Promise.all([
    fetchAllRows<{
      tmdb_id: number
      media_type: string
      title: string
      personal_rating: number | null
      watched_at: string | null
    }>((from, to) =>
      db
        .from('user_titles')
        .select('tmdb_id, media_type, title, personal_rating, watched_at')
        .eq('user_id', userId)
        .eq('status', 'watched')
        .order('tmdb_id', { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{
      tmdb_id: number
      media_type: string
      title: string
      rating: number | null
      watched_on: string
    }>((from, to) =>
      db
        .from('user_diary')
        .select('tmdb_id, media_type, title, rating, watched_on')
        .eq('user_id', userId)
        .order('id', { ascending: true })
        .range(from, to),
    ),
    // Episodi visti: servono per contare le ore delle serie, che finora non
    // entravano nel totale (solo i film avevano una durata), e con la loro
    // data per i giorni di fila e il confronto con l'anno prima.
    fetchAllRows<{ tv_id: number; watched_at: string | null }>((from, to) =>
      db
        .from('user_episodes')
        .select('tv_id, watched_at')
        .eq('user_id', userId)
        .order('tv_id', { ascending: true })
        .range(from, to),
    ).catch(() => [] as { tv_id: number; watched_at: string | null }[]),
  ])

  // Unisci diario + visti in un set di riferimenti unici (chiave id:tipo). Per il
  // voto preferiamo il diario (più recente e specifico per visione); l'anno di
  // visione viene dalla data del diario.
  const byKey = new Map<string, WatchedRef>()
  for (const t of titles) {
    const type = toTmdbType(t.media_type)
    byKey.set(`${type}:${t.tmdb_id}`, {
      tmdbId: t.tmdb_id,
      type,
      ciak: t.media_type,
      title: t.title,
      rating: t.personal_rating,
      watchedYear: null,
    })
  }
  for (const d of diary) {
    const type = toTmdbType(d.media_type)
    const key = `${type}:${d.tmdb_id}`
    const year = Number(d.watched_on.slice(0, 4)) || null
    const existing = byKey.get(key)
    if (existing) {
      if (d.rating != null) existing.rating = d.rating
      // tieni l'anno di visione più recente
      if (year && (!existing.watchedYear || year > existing.watchedYear)) {
        existing.watchedYear = year
      }
    } else {
      byKey.set(key, { tmdbId: d.tmdb_id, type, ciak: d.media_type, title: d.title, rating: d.rating, watchedYear: year })
    }
  }

  const refs = [...byKey.values()]

  // Quanti episodi hai visto per ogni serie: moltiplicati per la durata di un
  // episodio danno le ore di serie.
  const episodesByTv = new Map<number, number>()
  for (const e of episodes) episodesByTv.set(e.tv_id, (episodesByTv.get(e.tv_id) ?? 0) + 1)

  // Istogramma voti + media (su tutti i titoli che hanno un voto).
  const rated = refs.filter((r) => r.rating != null) as (WatchedRef & { rating: number })[]
  const ratingHistogram = Array.from({ length: 10 }, (_, i) => {
    const half = (i + 1) * 0.5
    return { half, count: rated.filter((r) => r.rating === half).length }
  })
  const avgRating = rated.length
    ? Math.round((rated.reduce((s, r) => s + r.rating, 0) / rated.length) * 100) / 100
    : null

  // Arricchimento via TMDB. Il tetto era di 200 titoli perché ogni titolo
  // costava TRE richieste pesanti (getDetail porta con sé raccomandazioni,
  // video, provider, traduzioni). Con una lettura leggera — una richiesta, solo
  // i campi che servono — e una cache su disco, l'intera collezione diventa
  // analizzabile: il tetto resta solo come difesa contro casi estremi.
  const toEnrich = refs.slice(0, ENRICH_CAP)
  const facts = getCachedFacts(toEnrich.map((r) => factsKey(r.type, r.tmdbId)))
  const daChiedere = toEnrich.filter((r) => {
    const f = facts.get(factsKey(r.type, r.tmdbId))
    return !f || daRileggere(r.type, f)
  })

  // Le serie di cui hai spuntato episodi senza averle fra i visti non si
  // chiedono a TMDB (non sono titoli tuoi da contare), ma se i loro fatti sono
  // già in cache danno la durata agli episodi del confronto fra gli anni.
  const giaInElenco = new Set(toEnrich.map((r) => factsKey(r.type, r.tmdbId)))
  const soloEpisodi = [...new Set(episodes.map((e) => factsKey('tv', e.tv_id)))].filter((k) => !giaInElenco.has(k))
  for (const [k, f] of getCachedFacts(soloEpisodi)) facts.set(k, f)

  const datiTempo: DatiTempo = {
    diario: diary.map((d) => ({
      chiave: factsKey(toTmdbType(d.media_type), d.tmdb_id),
      giorno: d.watched_on.slice(0, 10),
      voto: d.rating,
      film: d.media_type === 'movie',
    })),
    episodi: episodes
      .filter((e) => e.watched_at)
      .map((e) => ({ chiave: factsKey('tv', e.tv_id), giorno: giornoLocale(new Date(e.watched_at as string)) })),
    visti: titles.map((t) => ({
      chiave: factsKey(toTmdbType(t.media_type), t.tmdb_id),
      giorno: t.watched_at ? giornoLocale(new Date(t.watched_at)) : null,
    })),
  }

  const aggrega = (): CinemaStats => ({
    ...aggregate(refs, toEnrich, facts, episodesByTv, diary, rated, avgRating, ratingHistogram),
    tempo: calcolaStatsTempo(datiTempo, facts, oggi),
  })

  // Prima emissione IMMEDIATA: conteggi, voti e ritmo dal diario non hanno
  // bisogno di TMDB, quindi la pagina può comparire subito invece di restare
  // bianca finché non è arrivato l'ultimo dei seicento titoli.
  onPartial?.(aggrega(), { done: toEnrich.length - daChiedere.length, total: toEnrich.length })

  // A blocchi: dopo ognuno salviamo in cache ed emettiamo. Così il progresso è
  // visibile, i numeri crescono sotto gli occhi, e chiudendo la pagina a metà
  // il lavoro già fatto NON va perso (prima si salvava solo alla fine).
  const BLOCCO = 40
  // I titoli che TMDB non restituisce vanno contati, non ignorati: è
  // esattamente così che le statistiche sono rimaste sbagliate a lungo — un
  // regista con quattro film invece di otto, e nessuna riga da nessuna parte a
  // dirlo. Si segnala UNA volta alla fine, col totale: seicento righe identiche
  // sarebbero rumore, «47 titoli su 600 non hanno risposto» è un'informazione.
  let falliti = 0
  let primoErrore: unknown = null
  for (let i = 0; i < daChiedere.length; i += BLOCCO) {
    const gruppo = daChiedere.slice(i, i + BLOCCO)
    const nuovi = new Map<string, TitleFacts>()
    await mapLimit(gruppo, CONCORRENZA, async (r) => {
      try {
        nuovi.set(factsKey(r.type, r.tmdbId), await fetchTitleFacts(r.type, r.tmdbId))
      } catch (e) {
        // Un titolo che non risponde non deve far fallire tutta la pagina.
        falliti++
        primoErrore ??= e
      }
    })
    cacheFacts(nuovi)
    for (const [k, v] of nuovi) facts.set(k, v)
    onPartial?.(aggrega(), {
      done: toEnrich.length - daChiedere.length + Math.min(i + BLOCCO, daChiedere.length),
      total: toEnrich.length,
    })
  }

  if (falliti > 0) {
    const dettaglio = primoErrore instanceof Error ? primoErrore.message : String(primoErrore)
    logFailure('statistiche: titoli non letti dal catalogo')(
      new Error(
        `${falliti} titoli su ${toEnrich.length} non hanno risposto, quindi generi, registi e ` +
          `durate qui sotto sono incompleti. Primo errore: ${dettaglio}`,
      ),
    )
  }

  return aggrega()
}

export interface StatsProgress {
  done: number
  total: number
}

// Mette insieme i numeri a partire da ciò che si sa FINORA: richiamabile a ogni
// blocco di titoli analizzati, così la pagina si riempie mentre carica.
function aggregate(
  refs: WatchedRef[],
  toEnrich: WatchedRef[],
  facts: Map<string, TitleFacts>,
  episodesByTv: Map<number, number>,
  diary: { watched_on: string }[],
  rated: (WatchedRef & { rating: number })[],
  avgRating: number | null,
  ratingHistogram: { half: number; count: number }[],
): Omit<CinemaStats, 'tempo'> {
  const tipoDi = (r: WatchedRef) => tipoStatistiche(r.ciak, facts.get(factsKey(r.type, r.tmdbId)))
  const conti = { film: 0, serie: 0, anime: 0, cartoni: 0 }
  for (const r of refs) conti[tipoDi(r)]++
  const details = toEnrich.map((r) => facts.get(factsKey(r.type, r.tmdbId)) ?? null)

  const genreCount = new Map<string, number>()
  const directorCount = new Map<string, number>()
  const actorCount = new Map<string, number>()
  const decadeCount = new Map<number, number>()
  let filmMinutes = 0
  let seriesMinutes = 0
  let enrichedCount = 0

  details.forEach((d, i) => {
    if (!d) return
    enrichedCount++
    const ref = toEnrich[i]
    for (const g of d.genres) genreCount.set(g, (genreCount.get(g) ?? 0) + 1)
    for (const dir of d.directors) directorCount.set(dir, (directorCount.get(dir) ?? 0) + 1)
    for (const c of d.cast) actorCount.set(c, (actorCount.get(c) ?? 0) + 1)
    if (ref.type === 'movie' && d.runtime) filmMinutes += d.runtime
    // Per una serie `runtime` è la durata di UN episodio. Se hai segnato i
    // singoli episodi contiamo quelli; altrimenti la serie risulta vista per
    // intero, e il totale della serie è la stima migliore che abbiamo — meglio
    // di zero, che era la risposta di prima per chiunque non tracci episodi.
    if (ref.type === 'tv' && d.runtime) {
      const segnati = episodesByTv.get(ref.tmdbId) ?? 0
      seriesMinutes += d.runtime * (segnati > 0 ? segnati : (d.episodes ?? 0))
    }
    const year = d.year ?? NaN
    if (!Number.isNaN(year) && year > 1870) {
      const decade = Math.floor(year / 10) * 10
      decadeCount.set(decade, (decadeCount.get(decade) ?? 0) + 1)
    }
  })

  const topN = (m: Map<string, number>, n: number): CountItem[] =>
    [...m.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, n)

  const decades = [...decadeCount.entries()]
    .map(([decade, count]) => ({ decade, count }))
    .sort((a, b) => a.decade - b.decade)

  // "Il tuo anno in film": recap per anno di visione (non duplica l'istogramma
  // globale dei voti, ma riassume volume e composizione dell'anno).
  const yearMap = new Map<
    number,
    { count: number; sum: number; rated: number; movies: number; series: number; anime: number; cartoni: number; fives: number }
  >()
  for (const r of refs) {
    if (!r.watchedYear) continue
    const y = yearMap.get(r.watchedYear) ?? { count: 0, sum: 0, rated: 0, movies: 0, series: 0, anime: 0, cartoni: 0, fives: 0 }
    y.count++
    const tipo = tipoDi(r)
    if (tipo === 'film') y.movies++
    else if (tipo === 'serie') y.series++
    else y[tipo]++
    if (r.rating != null) {
      y.sum += r.rating
      y.rated++
      if (r.rating === 5) y.fives++
    }
    yearMap.set(r.watchedYear, y)
  }
  const yearsInFilm: YearInFilm[] = [...yearMap.entries()]
    .map(([year, v]) => ({
      year,
      count: v.count,
      avgRating: v.rated ? Math.round((v.sum / v.rated) * 100) / 100 : null,
      movies: v.movies,
      series: v.series,
      anime: v.anime,
      cartoni: v.cartoni,
      fiveStars: v.fives,
    }))
    .sort((a, b) => b.year - a.year)

  return {
    totalTitles: refs.length,
    movies: conti.film,
    series: conti.serie,
    anime: conti.anime,
    cartoni: conti.cartoni,
    filmHours: Math.round(filmMinutes / 60),
    seriesHours: Math.round(seriesMinutes / 60),
    rhythm: computeWatchRhythm(diary),
    ratedCount: rated.length,
    avgRating,
    ratingHistogram,
    topGenres: topN(genreCount, 8),
    topDirectors: topN(directorCount, 8),
    topActors: topN(actorCount, 10),
    decades,
    yearsInFilm,
    enrichedCount,
    cappedAt: refs.length > ENRICH_CAP ? ENRICH_CAP : null,
  }
}
