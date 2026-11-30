import type { BrowseSort } from './tmdb'
import type { MediaItem, Person } from './types'

// I filtri della scheda Titoli di Cerca, come logica pura: la pagina li tiene
// nello stato, qui si decide cosa passa e in che ordine.

// Le schede di Cerca. Gli strumenti AI (Canzone, Foto) vivono nell'hub "/ai":
// qui si cerca solo nel catalogo.
export type Mode = 'titles' | 'people' | 'studios' | 'collections'

// "Tipo" dentro Titoli: i tipi veri più i cataloghi derivati dell'animazione
// (anime / cartoni), che stanno sotto Titoli invece di avere una scheda loro.
export type Kind = 'all' | 'movie' | 'tv' | 'anime' | 'cartoons'

// "Ordina" della scheda Titoli (la popolarità tiene l'ordine dell'API).
export type TitleSort = 'relevance' | 'date_desc' | 'date_asc' | 'rating_desc'

export interface FiltriTitoli {
  kind: Kind
  minRating: number
  year: string
  lang: string
}

// Filtro per ruolo delle persone: corrisponde a known_for_department di TMDB.
export const ROLES: { value: string; label: string; dept: string | null }[] = [
  { value: 'all', label: 'Tutti', dept: null },
  { value: 'acting', label: 'Attori', dept: 'Acting' },
  { value: 'directing', label: 'Registi', dept: 'Directing' },
  { value: 'composing', label: 'Compositori', dept: 'Sound' },
  { value: 'writing', label: 'Sceneggiatori', dept: 'Writing' },
]

export const isAnimazione = (kind: Kind): kind is 'anime' | 'cartoons' =>
  kind === 'anime' || kind === 'cartoons'

// Porta "Ordina" sul BrowseSort di TMDB: così le pagine di anime e cartoni
// arrivano già ordinate e "Carica altri" non deve mai riordinare lato client
// l'elenco accumulato.
export function toBrowseSort(s: TitleSort): BrowseSort {
  if (s === 'date_desc') return 'date_desc'
  if (s === 'date_asc') return 'date_asc'
  if (s === 'rating_desc') return 'rating'
  return 'popular'
}

// Fra i risultati di una ricerca per nome, gli anime (animazione giapponese)
// o i cartoni (animazione non giapponese), da genere e lingua originale.
export function filterKind(kind: 'anime' | 'cartoons', items: MediaItem[]): MediaItem[] {
  const isAnimation = (i: MediaItem) => i.genreIds.includes(16)
  if (kind === 'anime') return items.filter((i) => isAnimation(i) && i.originalLanguage === 'ja')
  return items.filter((i) => isAnimation(i) && i.originalLanguage !== 'ja')
}

export function passaFiltri(r: MediaItem, f: FiltriTitoli): boolean {
  if ((f.kind === 'movie' || f.kind === 'tv') && r.mediaType !== f.kind) return false
  if (r.voteAverage < f.minRating) return false
  if (f.year && r.releaseDate?.slice(0, 4) !== f.year) return false
  if (f.lang && r.originalLanguage !== f.lang) return false
  return true
}

// Filtra e basta, senza riordinare: per le liste paginate di anime e cartoni,
// le cui pagine arrivano già ordinate dal server (toBrowseSort). Riordinare a
// ogni "Carica altri" rimescolerebbe i titoli già a schermo, e la lista
// sembrerebbe ricreata invece che continuata.
export function filtraSenzaOrdinare(items: MediaItem[], f: FiltriTitoli): MediaItem[] {
  return items.filter((r) => passaFiltri(r, f))
}

// Filtra e ordina un blocco unico (ricerca, tendenze), dove non c'è
// paginazione da rispettare. La popolarità tiene l'ordine dell'API; per data
// i titoli senza data vanno in fondo.
export function filtraEOrdina(items: MediaItem[], f: FiltriTitoli, sortBy: TitleSort): MediaItem[] {
  const list = filtraSenzaOrdinare(items, f)
  const byDate = (a: MediaItem, b: MediaItem, dir: 'asc' | 'desc') => {
    if (!a.releaseDate && !b.releaseDate) return 0
    if (!a.releaseDate) return 1
    if (!b.releaseDate) return -1
    return dir === 'asc'
      ? a.releaseDate.localeCompare(b.releaseDate)
      : b.releaseDate.localeCompare(a.releaseDate)
  }
  if (sortBy === 'date_desc') return [...list].sort((a, b) => byDate(a, b, 'desc'))
  if (sortBy === 'date_asc') return [...list].sort((a, b) => byDate(a, b, 'asc'))
  if (sortBy === 'rating_desc') return [...list].sort((a, b) => b.voteAverage - a.voteAverage)
  return list
}

// I risultati di una ricerca per titolo: con anime o cartoni scelti, prima si
// tengono solo quelli (la ricerca per nome li mescola a tutto il resto).
export function filtraRisultati(items: MediaItem[], f: FiltriTitoli, sortBy: TitleSort): MediaItem[] {
  const base = isAnimazione(f.kind) ? filterKind(f.kind, items) : items
  return filtraEOrdina(base, f, sortBy)
}

// La fila "Di tendenza" segue il Tipo (Film / Serie TV).
export function tendenzePerTipo(items: MediaItem[], kind: Kind): MediaItem[] {
  return kind === 'movie' || kind === 'tv' ? items.filter((i) => i.mediaType === kind) : items
}

export function filtraPerRuolo(people: Person[], role: string): Person[] {
  const dept = ROLES.find((r) => r.value === role)?.dept
  if (!dept) return people
  return people.filter((p) => p.department === dept)
}
