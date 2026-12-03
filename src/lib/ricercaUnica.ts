import { normalizzaTitolo, type VoceStreaming } from './streaming'
import { STATUS_LABELS, type MediaItem, type UserTitle } from './types'

// La ricerca unica (Ctrl+K, o 🔎 nella barra): una casella da ogni pagina che
// trova un titolo dovunque sia e porta dritto alla cosa da fare. Prima ciò che
// si può guardare subito (la videoteca), poi ciò che si conosce (l'archivio),
// poi il resto del catalogo. Videoteca e archivio si cercano sulle copie già
// in memoria, senza rete: rispondono mentre si scrive.

// La barra in alto apre la ricerca con questo evento (il 🔎 per chi non ha
// la tastiera).
export const EVENTO_CERCA_OVUNQUE = 'ciak:cerca-ovunque'

export interface Risultato {
  chiave: string // `${tipo}-${id}`, o l'id del video se non riconosciuto
  titolo: string
  sotto: string
  poster: string | null
  // Al posto della locandina, per le pagine.
  icona?: string
  azione: string
  href: string
}

export const PER_GRUPPO = 5

// Quanto un titolo risponde alla ricerca: 2 se comincia così, 1 se la
// contiene, 0 se no. Senza accenti né punteggiatura.
export function punteggio(titolo: string, domanda: string): number {
  const t = normalizzaTitolo(titolo)
  const q = normalizzaTitolo(domanda)
  if (!q) return 0
  if (t.startsWith(q)) return 2
  return t.includes(q) ? 1 : 0
}

function migliori<T>(elementi: T[], titolo: (x: T) => string, domanda: string): T[] {
  return elementi
    .map((x) => ({ x, p: punteggio(titolo(x), domanda) }))
    .filter((r) => r.p > 0)
    .sort((a, b) => b.p - a.p || titolo(a.x).localeCompare(titolo(b.x), 'it'))
    .map((r) => r.x)
}

// La videoteca: un film parte, una serie (tanti file, un titolo) si prende
// dalla cineteca, che la mette in mano. Solo i video riconosciuti: gli altri
// hanno nomi di file, che la ricerca dell'elenco già copre.
export function nellaVideoteca(voci: VoceStreaming[], domanda: string): Risultato[] {
  const perTitolo = new Map<string, VoceStreaming>()
  for (const v of voci) {
    if (!v.tmdb_id || !v.media_type || !v.titolo) continue
    const k = `${v.media_type}-${v.tmdb_id}`
    if (!perTitolo.has(k)) perTitolo.set(k, v)
  }
  return migliori([...perTitolo.entries()], ([, v]) => v.titolo ?? '', domanda)
    .slice(0, PER_GRUPPO)
    .map(([k, v]) =>
      v.media_type === 'tv'
        ? { chiave: k, titolo: v.titolo!, sotto: 'Serie nella videoteca', poster: v.poster_path, azione: '🎞️ Prendila', href: `/streaming/cineteca?prendi=${k}` }
        : { chiave: k, titolo: v.titolo!, sotto: 'Film nella videoteca', poster: v.poster_path, azione: '▶ Guarda', href: `/streaming/${v.drive_file_id}` },
    )
}

const tipoTmdb = (t: UserTitle) => (t.media_type === 'movie' ? 'movie' : 'tv')

export function nellArchivio(titoli: UserTitle[], domanda: string): Risultato[] {
  const visti = new Set<string>()
  return migliori(titoli, (t) => t.title, domanda)
    .filter((t) => {
      const k = `${tipoTmdb(t)}-${t.tmdb_id}`
      if (visti.has(k)) return false
      visti.add(k)
      return true
    })
    .slice(0, PER_GRUPPO)
    .map((t) => ({
      chiave: `${tipoTmdb(t)}-${t.tmdb_id}`,
      titolo: t.title,
      sotto: [STATUS_LABELS[t.status], t.personal_rating ? `★ ${String(t.personal_rating).replace('.', ',')}` : null, t.is_favorite ? '♥' : null].filter(Boolean).join(' · '),
      poster: t.poster_path,
      azione: 'Apri la scheda',
      href: `/title/${tipoTmdb(t)}/${t.tmdb_id}`,
    }))
}

// Il catalogo: ciò che non è già sopra (lo stesso titolo due volte confonde).
export function nelCatalogo(risultati: MediaItem[], giaTrovati: Set<string>): Risultato[] {
  return risultati
    .filter((m) => !giaTrovati.has(`${m.mediaType}-${m.id}`))
    .slice(0, PER_GRUPPO)
    .map((m) => ({
      chiave: `${m.mediaType}-${m.id}`,
      titolo: m.title,
      sotto: [m.mediaType === 'movie' ? 'Film' : 'Serie', m.releaseDate?.slice(0, 4)].filter(Boolean).join(' · '),
      poster: m.posterPath,
      azione: 'Apri la scheda',
      href: `/title/${m.mediaType}/${m.id}`,
    }))
}

// ── Le pagine ───────────────────────────────────────────────────────────────
// Ctrl+K porta anche alle pagine: «valigia», «statistiche», «impostazioni».
// Con le parole che si direbbero per cercarle («doppioni» per la Salute,
// «oscar» per i Premi): chi cerca una pagina non ne sa sempre il nome.

export interface Pagina {
  titolo: string
  icona: string
  href: string
  parole: string[]
}

export const PAGINE: Pagina[] = [
  { titolo: 'Sala', icona: '🏠', href: '/', parole: ['home', 'inizio', 'riprendi'] },
  { titolo: 'Cerca nel catalogo', icona: '🔍', href: '/search', parole: ['esplora', 'generi', 'persone', 'studi'] },
  { titolo: 'Videoteca', icona: '🎬', href: '/streaming', parole: ['film', 'elenco', 'streaming', 'guarda'] },
  { titolo: 'Cineteca', icona: '🎞️', href: '/streaming/cineteca', parole: ['negozio', 'scaffali', 'commesso', 'custodie'] },
  { titolo: 'Salute della videoteca', icona: '🩺', href: '/streaming/salute', parole: ['file rotti', 'doppioni', 'spazio', 'sottotitoli', 'episodi mancanti'] },
  { titolo: 'Prepara la valigia', icona: '🧳', href: '/streaming/valigia', parole: ['viaggio', 'offline', 'senza rete', 'scarica'] },
  { titolo: 'Cerca nei dialoghi', icona: '💬', href: '/streaming/dialoghi', parole: ['battute', 'frasi', 'citazioni'] },
  { titolo: 'Il tuo anno in videoteca', icona: '📅', href: '/streaming/anno', parole: ['riepilogo', 'wrapped'] },
  { titolo: 'Il tuo anno', icona: '📅', href: '/anno', parole: ['riepilogo', 'wrapped'] },
  { titolo: 'Statistiche', icona: '📊', href: '/statistiche', parole: ['numeri', 'grafici', 'registi', 'attori'] },
  { titolo: 'Visti e diario', icona: '📖', href: '/diario', parole: ['diario', 'visti', 'cronologia'] },
  { titolo: 'Da vedere', icona: '🎟️', href: '/lists/watchlist', parole: ['watchlist', 'lista'] },
  { titolo: 'In corso', icona: '📺', href: '/lists/in-progress', parole: ['serie', 'lista'] },
  { titolo: 'Abbandonati', icona: '🗑️', href: '/lists/abandoned', parole: ['lista'] },
  { titolo: 'Preferiti', icona: '❤️', href: '/favorites', parole: ['cuore', 'amati'] },
  { titolo: 'Liste personali', icona: '📋', href: '/liste', parole: ['raccolte', 'liste'] },
  { titolo: 'Profilo', icona: '👤', href: '/profilo', parole: ['nickname', 'avatar', 'profilo cinefilo'] },
  { titolo: 'Impostazioni', icona: '⚙️', href: '/settings', parole: ['opzioni', 'notifiche', 'profilo bambini', 'sensibilita mouse', 'backup', 'server di casa', 'jellyfin'] },
  { titolo: 'Guida', icona: '❓', href: '/guida', parole: ['aiuto', 'come si usa'] },
  { titolo: 'In arrivo', icona: '🗓️', href: '/in-arrivo', parole: ['uscite', 'prossimamente'] },
  { titolo: 'Da recuperare', icona: '🏆', href: '/da-recuperare', parole: ['classici', 'classifica'] },
  { titolo: 'Saghe', icona: '📚', href: '/saghe', parole: ['collezioni', 'cofanetti'] },
  { titolo: 'Premi', icona: '🏅', href: '/premi', parole: ['oscar', 'palma', 'leone', 'festival'] },
  { titolo: 'AI: stasera cosa guardo', icona: '✨', href: '/ai', parole: ['stasera', 'consigli', 'intelligenza artificiale'] },
]

export const PAGINE_MOSTRATE = 4

// Il nome della pagina vale più delle sue parole: «sala» trova la Sala prima
// di «Salute». Le parole contano solo dall'inizio di una parola, perché
// «re» dentro «registi» non è una ricerca di pagine.
export function nellePagine(domanda: string): Risultato[] {
  const q = normalizzaTitolo(domanda)
  if (q.length < 2) return []
  return PAGINE.map((p) => {
    const nome = punteggio(p.titolo, domanda) * 2
    const parole = p.parole.some((w) => normalizzaTitolo(w).split(' ').some((x) => x.startsWith(q)) || normalizzaTitolo(w).startsWith(q)) ? 1 : 0
    return { p, voto: Math.max(nome, parole) }
  })
    .filter((r) => r.voto > 0)
    .sort((a, b) => b.voto - a.voto)
    .slice(0, PAGINE_MOSTRATE)
    .map(({ p }) => ({ chiave: `pagina-${p.href}`, titolo: p.titolo, sotto: 'Pagina di Ciak', poster: null, icona: p.icona, azione: 'Vai', href: p.href }))
}
