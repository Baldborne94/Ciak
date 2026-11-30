// I colori della locandina: dai pixel di una copia piccola del poster, i due o
// tre colori che la caratterizzano, e da quelli un'atmosfera per la scheda del
// titolo (una sfumatura dietro la testata e un accento per bordo e alone).
//
// Tutto puro: chi carica l'immagine e legge il canvas è `useColoriLocandina`.

export type Rgb = readonly [number, number, number]

// Lo sfondo del tema scuro (theatre-950 in index.css) e il testo più chiaro
// che ci sta sopra (zinc-100): i due capi di ogni controllo di contrasto.
const SFONDO: Rgb = [10, 10, 15]
const TESTO: Rgb = [244, 244, 245]

// Luminanza relativa (WCAG 2): la base del rapporto di contrasto.
export function luminanza([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrasto(a: Rgb, b: Rgb): number {
  const [chiaro, scuro] = [luminanza(a), luminanza(b)].sort((x, y) => y - x)
  return (chiaro + 0.05) / (scuro + 0.05)
}

// Saturazione alla HSV (0–1): quanto un colore è colore e non grigio. Su HSV
// e non HSL perché un rosso scuro, per HSL, sarebbe «poco saturo».
function saturazione([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b)
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max
}

function distanza(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

// Quasi nero e quasi bianco non dicono niente della locandina: sono i bordi,
// le scritte dei crediti, il cielo bruciato. Si scartano prima di contare.
function insignificante(c: Rgb): boolean {
  const max = Math.max(...c)
  if (max < 40) return true
  return Math.min(...c) > 215
}

// Due colori più vicini di così sembrano lo stesso: se ne tiene uno solo.
const DISTANZA_MINIMA = 60

// I colori dominanti, dal più caratteristico. `pixel` è il formato di
// `ImageData.data` (RGBA, un byte per canale). Ogni pixel cade in una casella
// (3 bit per canale, 512 caselle), e una casella vale quanti pixel ha, pesati
// per la saturazione: una locandina grigia con una macchia rossa è «quella
// rossa», non «quella grigia». Il colore della casella è la media dei suoi
// pixel, non il suo angolo: così resta il colore vero.
export function paletteDaPixel(pixel: ArrayLike<number>, quanti = 3): Rgb[] {
  const caselle = new Map<number, { r: number; g: number; b: number; n: number }>()
  for (let i = 0; i + 3 < pixel.length; i += 4) {
    if (pixel[i + 3] < 128) continue // trasparente
    const c: Rgb = [pixel[i], pixel[i + 1], pixel[i + 2]]
    if (insignificante(c)) continue
    const chiave = ((c[0] >> 5) << 6) | ((c[1] >> 5) << 3) | (c[2] >> 5)
    const k = caselle.get(chiave) ?? { r: 0, g: 0, b: 0, n: 0 }
    k.r += c[0]
    k.g += c[1]
    k.b += c[2]
    k.n += 1
    caselle.set(chiave, k)
  }
  const candidati = [...caselle.values()]
    .map((k) => {
      const colore: Rgb = [Math.round(k.r / k.n), Math.round(k.g / k.n), Math.round(k.b / k.n)]
      return { colore, peso: k.n * (0.25 + saturazione(colore)) }
    })
    .sort((a, b) => b.peso - a.peso)
  const scelti: Rgb[] = []
  for (const { colore } of candidati) {
    if (scelti.length >= quanti) break
    if (scelti.every((s) => distanza(s, colore) >= DISTANZA_MINIMA)) scelti.push(colore)
  }
  return scelti
}

// Avvicina un colore al nero, nella stessa tinta, finché il testo chiaro ci
// sta sopra con un contrasto da testo lungo (AAA, 7:1). La sfumatura è sotto
// la trama: deve restare leggibile anche dove il colore è pieno.
export function perSfondo(c: Rgb, minimo = 7): Rgb {
  let f = 1
  let out: Rgb = c
  while (contrasto(out, TESTO) < minimo && f > 0) {
    f = Math.max(0, f - 0.05)
    out = [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)]
  }
  return out
}

// Il contrario per l'accento (bordo, alone): deve vedersi sul fondo scuro,
// almeno 3:1 come chiede WCAG a un elemento grafico. Lo si schiarisce verso
// il bianco quanto basta, così la tinta resta riconoscibile.
export function perAccento(c: Rgb, minimo = 3): Rgb {
  let t = 0
  let out: Rgb = c
  while (contrasto(out, SFONDO) < minimo && t < 1) {
    t = Math.min(1, t + 0.05)
    const verso = (v: number) => Math.round(v + (255 - v) * t)
    out = [verso(c[0]), verso(c[1]), verso(c[2])]
  }
  return out
}

// Per le variabili CSS: «r g b», come le altre del tema (`--colour-*`), così si
// usano con un'opacità qualunque: rgb(var(--locandina-1) / 0.4).
export function canali([r, g, b]: Rgb): string {
  return `${r} ${g} ${b}`
}

export interface ColoriLocandina {
  // Due colori scuri per la sfumatura (il secondo ripete il primo se la
  // locandina ne ha uno solo) e uno vivo per l'accento.
  sfondo: [Rgb, Rgb]
  accento: Rgb
}

// Dalla palette all'atmosfera. Null se la locandina non ha colori che
// valgano (tutta in bianco e nero): allora la scheda resta com'è.
export function coloriDaPalette(palette: Rgb[]): ColoriLocandina | null {
  if (palette.length === 0) return null
  const [primo, secondo = primo] = palette
  // L'accento è il più saturo dei tre: è quello che si nota sul bordo.
  const vivo = [...palette].sort((a, b) => saturazione(b) - saturazione(a))[0]
  return { sfondo: [perSfondo(primo), perSfondo(secondo)], accento: perAccento(vivo) }
}

// Le variabili CSS che la testata della scheda legge.
export function variabiliLocandina(c: ColoriLocandina): Record<string, string> {
  return {
    '--locandina-1': canali(c.sfondo[0]),
    '--locandina-2': canali(c.sfondo[1]),
    '--locandina-accento': canali(c.accento),
  }
}
