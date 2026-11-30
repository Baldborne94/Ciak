// Le anteprime sulla barra del tempo: passandoci sopra si vede il fotogramma
// di quel punto, per trovare una scena senza saltare alla cieca.
//
// Dal server di casa le dà Jellyfin, se le ha preparate (il «trickplay»):
// mosaici JPEG di miniature, una ogni tot secondi, righe per colonne in ogni
// immagine. Dal disco non c'è niente di pronto: un secondo video, piccolo e
// muto, sullo stesso file, che salta al punto (vedi AnteprimaBarra).

export interface Trickplay {
  larghezza: number // di una miniatura
  altezza: number
  colonne: number // miniature per riga di un mosaico
  righe: number
  numero: number // miniature in tutto
  intervalloMs: number
  // L'indirizzo del mosaico n è `${base}${n}.jpg?${query}`.
  base: string
  query: string
}

interface TrickplayGrezzo {
  Width: number
  Height: number
  TileWidth: number
  TileHeight: number
  ThumbnailCount: number
  Interval: number
}

// Jellyfin scrive gli id ora coi trattini ora senza: si confrontano senza.
const normale = (id: string) => id.toLowerCase().replace(/-/g, '')

// Le anteprime di una sorgente (una versione del film), della larghezza più
// piccola che Jellyfin ha: sono miniature, e scaricano prima.
export function trickplayDa(
  grezzo: Record<string, Record<string, TrickplayGrezzo>> | undefined,
  sorgente: string,
  server: string,
  query: string,
): Trickplay | null {
  if (!grezzo) return null
  const chiave = Object.keys(grezzo).find((k) => normale(k) === normale(sorgente))
  const larghezze = chiave ? Object.values(grezzo[chiave]) : []
  const t = larghezze.filter((l) => l.ThumbnailCount > 0 && l.Interval > 0).sort((a, b) => a.Width - b.Width)[0]
  if (!t) return null
  return {
    larghezza: t.Width,
    altezza: t.Height,
    colonne: t.TileWidth,
    righe: t.TileHeight,
    numero: t.ThumbnailCount,
    intervalloMs: t.Interval,
    base: `${server}/Videos/${sorgente}/Trickplay/${t.Width}/`,
    query: `MediaSourceId=${sorgente}&${query}`,
  }
}

// Quale mosaico e dove sta, dentro, la miniatura di quel secondo.
export function riquadroTrickplay(t: Trickplay, secondi: number): { url: string; x: number; y: number } {
  const n = Math.min(t.numero - 1, Math.max(0, Math.floor((secondi * 1000) / t.intervalloMs)))
  const perMosaico = t.colonne * t.righe
  const dentro = n % perMosaico
  return {
    url: `${t.base}${Math.floor(n / perMosaico)}.jpg?${t.query}`,
    x: (dentro % t.colonne) * t.larghezza,
    y: Math.floor(dentro / t.colonne) * t.altezza,
  }
}

// Il secondo sotto il puntatore, sulla barra larga `larghezza` pixel.
export function tempoDaPuntatore(x: number, larghezza: number, durata: number): number {
  if (larghezza <= 0 || durata <= 0) return 0
  return Math.min(durata, Math.max(0, (x / larghezza) * durata))
}

// Da dove prendere le anteprime: il mosaico di Jellyfin o il file stesso.
export type SorgenteAnteprime = { tipo: 'trickplay'; trickplay: Trickplay } | { tipo: 'video'; src: string } | null

export function sorgenteAnteprime(casa: boolean, trickplay: Trickplay | null | undefined, src: string | undefined): SorgenteAnteprime {
  // Dal server di casa un secondo flusso costerebbe una seconda conversione:
  // solo il mosaico, se c'è.
  if (casa) return trickplay ? { tipo: 'trickplay', trickplay } : null
  return src ? { tipo: 'video', src } : null
}
