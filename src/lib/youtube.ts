// La sezione YouTube della videoteca: i video scaricati da YouTube (con
// yt-dlp o simili) in una cartella «YouTube» dentro quella collegata. Non sono
// film né serie: TMDB non li conosce, e cercarli voleva dire ricerche inutili,
// titoli «da riconoscere» in Salute e, peggio, abbinamenti sbagliati a un film
// col nome simile. Qui si guardano e basta: il titolo dal nome del file, la
// copertina dalla miniatura accanto (`--write-thumbnail`), lo scaffale dalla
// sottocartella (un canale, una playlist).

export const NOME_SEZIONE = 'YouTube'

// «YouTube», «youtube», «You Tube»: la cartella di primo livello.
export function cartellaYoutube(categoria: string | null | undefined): boolean {
  return !!categoria && /^\s*you\s*tube\s*$/i.test(categoria)
}

export function eYoutube(v: { categoria?: string | null }): boolean {
  return cartellaYoutube(v.categoria)
}

// Il titolo dal nome del file: senza estensione e senza il codice del video
// che yt-dlp aggiunge in fondo («Titolo [dQw4w9WgXcQ].mp4»).
export function titoloYoutube(nome: string): string {
  const senza = nome
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/\s*\[[A-Za-z0-9_-]{11}\]\s*$/, '')
    .trim()
  return senza || nome
}

// Lo scaffale della Cineteca: la sottocartella (il canale, la playlist), o
// «Video» per quelli messi direttamente in YouTube.
export const SENZA_CANALE = 'Video'
export function canaleYoutube(v: { cartella: string | null }): string {
  return v.cartella?.trim() || SENZA_CANALE
}

// La miniatura accanto al video: lo stesso nome con un'estensione d'immagine
// (yt-dlp scrive «Titolo [id].webp», o .jpg). Fra i nomi dati, quella del video.
const IMMAGINE = /\.(jpe?g|png|webp)$/i
export function miniaturaDi(video: string, accanto: string[]): string | null {
  const base = video.replace(/\.[a-z0-9]{2,4}$/i, '')
  return accanto.find((n) => IMMAGINE.test(n) && n.replace(IMMAGINE, '') === base) ?? null
}
