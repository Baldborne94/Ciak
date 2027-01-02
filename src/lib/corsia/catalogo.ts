import { factsKey, getCachedFacts } from '../titleFactsCache'
import type { TitleFacts } from '../types'
import { analizzaNomeFilm } from '../sottotitoli'
import { formato, type Supporto } from './formati'
import type { VideoFile } from '../fileVideo'
import type { VoceStreaming } from '../streaming'
import { eYoutube } from '../youtube'
import { posterUrl } from '../tmdb'

export interface FilmCorsia {
  id: string
  titolo: string
  file: string
  poster: string | null
  hd?: string | null
  dati?: TitleFacts
  generi?: number[]
  chiave?: string
  serie?: string
  stagione?: number | null
  numero?: number | null
  cartella?: string | null
  cofanetto?: { tipo: 'Serie' | 'Saga'; dischi: FilmCorsia[]; selezione: number }
  episodio?: string
  anno?: number
  minuti?: number
  supporto?: Supporto
}
export const capienza = 720

export function catalogo(video: VideoFile[], archivio: Map<string, VoceStreaming>) {
  const film: FilmCorsia[] = []
  // Una sola lettura per l'intero catalogo, senza interrogare TMDB per ogni episodio.
  const dati = getCachedFacts(
    Array.from(archivio.values()).flatMap((v) =>
      v.media_type && v.tmdb_id ? [factsKey(v.media_type, v.tmdb_id)] : [],
    ),
  )
  for (const v of video) {
    const voce = archivio.get(v.id)
    if (!voce?.tmdb_id || !voce.media_type || eYoutube(v)) continue
    const titolo = voce.titolo || v.name
    const base = {
      id: v.id,
      chiave: voce.media_type + '-' + voce.tmdb_id,
      serie: voce.media_type === 'tv' ? titolo : undefined,
      stagione: voce.stagione,
      numero: voce.episodio,
      cartella: v.cartella,
      titolo,
      file: v.name,
      poster: posterUrl(voce.poster_path, 'w185'),
    }
    const fonti = [v.name, v.cartella, v.serie, v.sopra].filter((s): s is string => !!s)
    const scheda = dati.get(factsKey(voce.media_type, voce.tmdb_id))
    // Senza accesso alle radici Jellyfin può rimanere solo la cartella S01.
    const anno = scheda?.year ?? fonti.map((s) => analizzaNomeFilm(s).anno).find(Boolean) ?? v.annoProduzione
    const episodio =
      voce.media_type === 'tv' && voce.episodio != null
        ? ' · ' + (voce.stagione != null ? 'S' + voce.stagione : '') + 'E' + voce.episodio
        : ''
    film.push({
      ...base,
      titolo: titolo + episodio,
      episodio: episodio.slice(3),
      anno,
      dati: scheda,
      supporto: formato(fonti.join(' / '), anno),
      hd: posterUrl(voce.poster_path, 'w500'),
      minuti: voce.durata ? Math.round(voce.durata / 60) : (scheda?.runtime ?? undefined),
    })
  }
  // Edizioni e parti distinte restano raggiungibili tramite il loro id di file.
  const ordine = new Intl.Collator('it', { numeric: true })
  return film.sort((a, b) => ordine.compare(a.titolo, b.titolo) || a.id.localeCompare(b.id))
}

function normalizza(t: string) {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/([se])0+(?=\d)/g, '$1')
    .replace(/\bs(\d+) e(\d+)\b/g, 's$1e$2')
    .trim()
}
export function cerca(film: FilmCorsia[], query: string) {
  const termini = normalizza(query).split(' ').filter(Boolean)
  if (!termini.length) return film
  return film.filter((f) => {
    const testo = normalizza([f.titolo, f.file, f.supporto, f.anno].join(' '))
    // Una sigla completa e i titoli molto brevi non sono prefissi di altre parole.
    return termini.every((t) =>
      t.length <= 2 || /^s\d+e\d+$/.test(t) ? (' ' + testo + ' ').includes(' ' + t + ' ') : testo.includes(t),
    )
  })
}
