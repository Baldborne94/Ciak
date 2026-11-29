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
export const NITIDEZZA = 2
export const u = (n: number) => n * NITIDEZZA

