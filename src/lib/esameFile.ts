import { sottotitoliPerVideo } from './sottotitoli'

// Il controllo dei file della videoteca, per la pagina «Salute della
// videoteca»: quali video sono rotti e quali non hanno sottotitoli italiani.
// Qui la logica pura; la lettura sta in cartellaLocale.ts (i file del disco)
// e jellyfin.ts (quelli del server di casa).

export interface EsameFile {
  id: string
  // Il file non si apre: scaricato a metà, o comincia con byte tutti a zero
  // (quelli trovati sul NAS dopo un download interrotto: ffprobe dice
  // «invalid data», il lettore resta nero).
  rotto: boolean
  // Ha sottotitoli italiani, dentro il file o accanto; null se non si sa (un
  // .srt accanto senza lingua nel nome potrebbe esserlo).
  italiano: boolean | null
}

// Quanti byte si leggono dall'inizio di ogni file: un MP4 sano lì ha «ftyp»,
// un MKV la sua firma. Pochi, per controllare centinaia di file in un attimo.
export const BYTE_INTESTAZIONE = 64

export function intestazioneVuota(byte: Uint8Array): boolean {
  return byte.every((b) => b === 0)
}

export function italianoDaLingue(lingue: (string | null)[]): boolean | null {
  if (lingue.some((l) => l === 'it' || l === 'ita')) return true
  return lingue.some((l) => l === null) ? null : false
}

// Dai file accanto al video, i suoi sottotitoli e la loro lingua (le stesse
// regole del lettore: vedi sottotitoliPerVideo).
export function italianoAccanto(nomeVideo: string, vicini: string[]): boolean | null {
  return italianoDaLingue(sottotitoliPerVideo(nomeVideo, vicini.map((name) => ({ id: name, name, mimeType: '' }))).map((s) => s.lingua))
}
