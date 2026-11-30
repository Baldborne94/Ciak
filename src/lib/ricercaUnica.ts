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
