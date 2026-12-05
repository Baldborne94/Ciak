import { eYoutube } from './youtube'
import { titoloVideo, type VideoFile } from './fileVideo'
import { titoloDaMostrare, type VoceStreaming } from './streaming'
import type { EsameFile } from './esameFile'
import { sonoParti } from './partiFilm'
import { pesoQualita, qualitaDaNome } from './qualitaVideo'

// La «Salute della videoteca»: cosa non va nei file, trovato invece di
// scoprirlo a mano un film alla volta. Qui le regole, logica pura; l'esame dei
// file sta in esameFile.ts, gli episodi mancanti in stagioniTmdb.ts.

// Come si chiama un video nella pagina: il titolo riconosciuto, o il nome del file.
export function nomeDi(v: VideoFile, archivio: Map<string, VoceStreaming>): string {
  const voce = archivio.get(v.id)
  return (voce && titoloDaMostrare(voce)) || titoloVideo(v)
}

// I video che non si aprono: dall'esame dei primi byte (cartella) o delle
// tracce (server di casa). Anche quelli in altri formati: un MKV rotto resta
// rotto anche convertito.
export function rotti(video: VideoFile[], esami: Map<string, EsameFile>): VideoFile[] {
  return video.filter((v) => esami.get(v.id)?.rotto)
}

// I video che TMDB non ha riconosciuto: senza titolo, locandina e «visto».
export function daRiconoscere(video: VideoFile[], archivio: Map<string, VoceStreaming>): VideoFile[] {
  // Un video di YouTube non si riconosce: non è un film di TMDB.
  return video.filter((v) => !eYoutube(v) && !archivio.get(v.id)?.tmdb_id)
}

export interface Doppione {
  chiave: string
  titolo: string
  file: VideoFile[]
}

// Lo stesso film, o lo stesso episodio, in più file. La chiave è composta
// (`movie-348`): un film e una serie possono avere lo stesso numero. Un
// episodio senza numero non si confronta: due «Speciali» non sono doppioni.
export function doppioni(video: VideoFile[], archivio: Map<string, VoceStreaming>): Doppione[] {
  const gruppi = new Map<string, VideoFile[]>()
  for (const v of video) {
    const voce = archivio.get(v.id)
    if (!voce?.tmdb_id || !voce.media_type) continue
    const isTv = voce.media_type === 'tv'
    if (isTv && (voce.stagione === null || voce.episodio === null)) continue
    const chiave = isTv ? `tv-${voce.tmdb_id}-${voce.stagione}-${voce.episodio}` : `movie-${voce.tmdb_id}`
    gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), v])
  }
  return [...gruppi.entries()]
    // Le parti numerate di un film a episodi (Memories) non sono copie.
    .filter(([, file]) => file.length > 1 && !sonoParti(file.map((v) => v.name)))
    // La versione migliore prima (4K HDR, 4K, 1080p…, dal nome del file), e a
    // pari qualità la più grande: di solito è quella da tenere.
    .map(([chiave, file]) => ({
      chiave,
      titolo: nomeDi(file[0], archivio),
      file: [...file].sort((a, b) => pesoQualita(qualitaDaNome(b.name)) - pesoQualita(qualitaDaNome(a.name)) || (b.size ?? 0) - (a.size ?? 0)),
    }))
    .sort((a, b) => a.titolo.localeCompare(b.titolo, 'it', { numeric: true }))
}

export interface SenzaItaliano {
  chiave: string
  titolo: string
  // I file senza italiano; di una serie, gli episodi.
  file: VideoFile[]
  // Di una serie, quanti episodi ha in tutto: «3 episodi su 5».
  totale: number
}

// I video senza sottotitoli italiani (quelli di cui si sa: «non si sa» non
// conta). Gli episodi di una serie insieme: cinquanta righe di Chernobyl non
// dicono niente più di una.
export function senzaItaliano(video: VideoFile[], esami: Map<string, EsameFile>, archivio: Map<string, VoceStreaming>): SenzaItaliano[] {
  const gruppi = new Map<string, SenzaItaliano>()
  for (const v of video) {
    // Un video di YouTube i sottotitoli italiani di solito non li ha, e non li cerca nessuno.
    if (eYoutube(v)) continue
    const voce = archivio.get(v.id)
    const serie = voce?.media_type === 'tv' && voce.tmdb_id ? `tv-${voce.tmdb_id}` : null
    const chiave = serie ?? v.id
    const g = gruppi.get(chiave) ?? { chiave, titolo: serie ? (voce?.titolo ?? titoloVideo(v)) : nomeDi(v, archivio), file: [], totale: 0 }
    g.totale++
    if (esami.get(v.id)?.italiano === false) g.file.push(v)
    gruppi.set(chiave, g)
  }
  return [...gruppi.values()].filter((g) => g.file.length > 0).sort((a, b) => a.titolo.localeCompare(b.titolo, 'it', { numeric: true }))
}

// Quanto pesa ciò che si è trovato: un file rotto non si guarda (rosso), un
// sottotitolo mancante si rimedia (ambra), lo spazio da liberare è solo
// un'occasione (neutro). Gli stessi colori nel riepilogo in cima.
export type Tono = 'grave' | 'avviso' | 'occasione'
export const COLORE_TONO: Record<Tono, string> = {
  grave: 'bg-red-500/20 text-red-300',
  avviso: 'bg-amber-500/20 text-amber-300',
  occasione: 'bg-sky-500/20 text-sky-300',
}
