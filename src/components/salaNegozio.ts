import type { CSSProperties } from 'react'

// Le misure e i modi di disegnare condivisi dai pezzi della sala del negozio
// (Negozio3D, ScaffaleNegozio, ArrediNegozio).

// Ogni piano dice al browser che la sua trasformazione cambierà: così lo
// disegna una volta e poi lo sposta soltanto, invece di ridisegnarlo alla
// nuova grandezza a ogni passo (misurato camminando in una corsia: dieci
// volte meno ridisegni). Il prezzo è che resta alla risoluzione del primo
// disegno, e da vicino sfocherebbe: per questo gli scaffali sono disegnati in
// grande e rimpiccioliti (vedi NITIDEZZA).
export const FERMO_NEL_DISEGNO: CSSProperties = { willChange: 'transform' }

// Un piano nello spazio: centrato in (x, altezza, z), girato di `y` gradi
// attorno alla verticale e di `x` attorno all'orizzontale.
export function piano(x: number, altezza: number, z: number, larghezza: number, alto: number, giro: { y?: number; x?: number } = {}): CSSProperties {
  return {
    position: 'absolute',
    left: -larghezza / 2,
    top: -alto / 2,
    width: larghezza,
    height: alto,
    transform: `translate3d(${x}px, ${-altezza}px, ${z}px) rotateY(${giro.y ?? 0}deg) rotateX(${giro.x ?? 0}deg)`,
    ...FERMO_NEL_DISEGNO,
  }
}

// I ripiani sporgono e le custodie ci stanno appoggiate sopra, un po' avanti
// rispetto al fondo: camminando scorrono a velocità diverse, ed è questo che
// dà spessore allo scaffale invece di farlo sembrare un manifesto.
export const SPORGENZA = 14
// Gli scaffali si disegnano al doppio e si rimpiccioliscono della metà: alla
// distanza da cui si guarda uno scaffale le copertine sono a schermo circa il
// doppio della loro misura, e disegnate in piccolo verrebbero sfocate. Più di
// così costerebbe memoria (cresce col quadrato) senza guadagno: le locandine
// stesse non hanno più dettaglio.
// Ciò che conta sono i pixel veri: due per punto bastano, ovunque. Su uno
// schermo già fitto (telefoni, tablet, i Retina) il browser disegna da sé a
// quella densità, e lì basta la misura vera. Prima valeva «il doppio sotto i
// 2»: un monitor 4K con Windows al 150% (1,5 pixel per punto) aveva scaffali
// a tre pixel per punto, nove volte l'area di uno schermo normale, e la
// memoria grafica finiva: le custodie lampeggiavano e la sala scattava.
export function nitidezzaPer(densita: number): number {
  return Math.max(1, 2 / Math.max(densita, 0.5))
}
export const NITIDEZZA = nitidezzaPer(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)
export const u = (n: number) => n * NITIDEZZA


// Un piano grande e senza dettagli (pavimento, soffitto, pareti, i fianchi
// delle gondole) si disegna piccolo e si ingrandisce. Il browser tiene nella
// memoria grafica ogni piano della sala per intero, anche la parte che non si
// vede (in 3D non sa calcolare quale sia), e alla stessa misura su qualunque
// schermo: pavimento e soffitto da soli pesavano più di tutti gli scaffali.
// Su un tablet la memoria finiva e pezzi interi di scaffale restavano vuoti o
// mezzi disegnati. Un quarto per lato è un sedicesimo della memoria (misurato),
// e su un colore pieno o una sfumatura non si nota. I disegni nello sfondo
// (piastrelle, plafoniere) vanno misurati nella misura ridotta: `/ riduzione`.
export const RIDUZIONE = 4
export function pianoLieve(
  x: number,
  altezza: number,
  z: number,
  larghezza: number,
  alto: number,
  giro: { y?: number; x?: number } = {},
  riduzione = RIDUZIONE,
): CSSProperties {
  const p = piano(x, altezza, z, larghezza / riduzione, alto / riduzione, giro)
  return { ...p, transform: `${p.transform} scale(${riduzione})` }
}
