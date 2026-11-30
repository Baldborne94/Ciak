import { contaComeVisto } from './fineVisione'
import { nomeDi } from './saluteVideoteca'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'
import type { GruppoSerie } from './videoteca'
import type { UserTitle } from './types'

// «Fare spazio sul disco»: ciò che hai finito da tempo e che non ti è rimasto
// nel cuore, dal più pesante. Lo dice e basta: cancellare lo decidi tu, uno
// per uno, con la conferma (vedi SalutePage). Logica pura, coi suoi test.
//
// Resta fuori: i preferiti, i voti da 4 in su, i «da rivedere», ciò che è a
// metà e ciò che hai visto di recente. Una serie conta solo finita, e intera:
// metà serie sul disco non serve a niente.

export interface DaLiberare {
  chiave: string
  titolo: string
  file: VideoFile[]
  byte: number
  // L'ultima volta che lo si è visto (ISO); null se è visto ma non si sa quando.
  vistoIl: string | null
}

const piuRecente = (date: (string | null | undefined)[]) => date.filter((d): d is string => !!d).sort().pop() ?? null

export function daLiberare({
  video,
  archivio,
  serie,
  titoli,
  prima,
}: {
  video: VideoFile[]
  archivio: Map<string, VoceStreaming>
  serie: Pick<GruppoSerie, 'chiave' | 'titolo' | 'tmdb' | 'episodi' | 'ids'>[]
  titoli: Pick<UserTitle, 'tmdb_id' | 'media_type' | 'status' | 'is_favorite' | 'personal_rating' | 'rewatch' | 'watched_at'>[]
  // Visto prima di questa data (ISO) vuol dire «da tempo».
  prima: string
}): DaLiberare[] {
  const titolo = new Map(titoli.map((t) => [`${t.media_type}-${t.tmdb_id}`, t]))
  const caro = (chiave: string) => {
    const t = titolo.get(chiave)
    return !!t && (t.is_favorite || t.rewatch || (t.personal_rating ?? 0) >= 4)
  }
  const perVideo = new Map(video.map((v) => [v.id, v]))
  const proposte: DaLiberare[] = []

  // Le serie: finite, intere.
  const diSerie = new Set<string>()
  for (const g of serie) {
    for (const id of g.ids) diSerie.add(id)
    if (g.episodi.length === 0 || !g.episodi.every((e) => e.visto) || caro(g.tmdb)) continue
    const vistoIl = piuRecente(g.episodi.map((e) => e.guardato ?? archivio.get(e.id)?.visto_il))
    if (vistoIl && vistoIl >= prima) continue
    const file = g.ids.flatMap((id) => perVideo.get(id) ?? [])
    proposte.push({ chiave: g.chiave, titolo: g.titolo, file, byte: file.reduce((n, v) => n + (v.size ?? 0), 0), vistoIl })
  }

  // I film: insieme i file dello stesso titolo (due copie si liberano insieme).
  const film = new Map<string, VideoFile[]>()
  for (const v of video) {
    if (diSerie.has(v.id)) continue
    const voce = archivio.get(v.id)
    const chiave = voce?.tmdb_id && voce.media_type === 'movie' ? `movie-${voce.tmdb_id}` : v.id
    film.set(chiave, [...(film.get(chiave) ?? []), v])
  }
  for (const [chiave, file] of film) {
    if (caro(chiave)) continue
    const voci = file.map((v) => archivio.get(v.id))
    const nelLettore = voci.some((x) => x && (x.visto_il || contaComeVisto(x.posizione, x.durata, x.secondi_visti ?? 0)))
    const nellArchivio = titolo.get(chiave)?.status === 'watched'
    if (!nelLettore && !nellArchivio) continue
    // A metà adesso (rivisto da capo): non è finito.
    if (voci.some((x) => x && !x.visto_il && x.posizione > 0 && !contaComeVisto(x.posizione, x.durata, x.secondi_visti ?? 0))) continue
    const vistoIl = piuRecente([...voci.map((x) => x?.visto_il), titolo.get(chiave)?.watched_at])
    if (vistoIl && vistoIl >= prima) continue
    proposte.push({ chiave, titolo: nomeDi(file[0], archivio), file, byte: file.reduce((n, v) => n + (v.size ?? 0), 0), vistoIl })
  }
  return proposte.sort((a, b) => b.byte - a.byte || a.titolo.localeCompare(b.titolo, 'it', { numeric: true }))
}

// «Visto da più di sei mesi»: la data prima della quale.
export function mesiFa(mesi: number, oggi = new Date()): string {
  const d = new Date(oggi)
  d.setMonth(d.getMonth() - mesi)
  return d.toISOString()
}
