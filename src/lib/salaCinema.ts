import type { Pianta, Posa, Rettangolo } from './negozio'

// La sala cinema della cineteca: dietro la parete di fondo, oltre una porta,
// una sala vera con lo schermo, le tende, le file di poltrone e la cabina del
// proiettore. Si entra camminando, o ci porta il disco: preso un film dalla
// libreria, si va in sala, le luci si abbassano, le tende si aprono, parte il
// conto alla rovescia della pellicola e lo schermo si allarga fino a diventare
// il lettore. Qui la pianta e il copione, senza browser; il disegno sta in
// src/components/SalaCinema.tsx.

export const CINEMA = {
  larghezza: 1000,
  profondita: 1200,
  porta: 260, // la larghezza del varco nella parete di fondo
  altezzaPorta: 270,
  schermo: { larghezza: 760, altezza: 428, daTerra: 120 },
  file: 4,
  poltroneLato: 4, // per lato del corridoio centrale
  poltrona: 70,
  corridoio: 180,
  passoFile: 130,
  primaFila: 460, // dallo schermo alla prima fila
} as const

export interface Poltrona {
  x: number
  z: number
  fila: number
}

export interface SalaCinemaPianta {
  stanza: Rettangolo
  // Il varco nella parete di fondo della cineteca, a z = stanza.z1.
  porta: { x0: number; x1: number; z: number }
  schermo: { x: number; z: number; y: number; larghezza: number; altezza: number }
  poltrone: Poltrona[]
  // La cabina del proiettore, in alto sulla parete della porta.
  proiettore: { x: number; z: number; y: number }
  // Dove ci si mette per vedere il film: nel corridoio, all'altezza della
  // terza fila, guardando lo schermo.
  posto: Posa
  // Le file di poltrone non si attraversano.
  arredi: Rettangolo[]
}

// La sala dietro la parete di fondo, centrata sulla cineteca.
export function conSalaCinema(pianta: Pianta): Pianta {
  const s = pianta.stanza
  const C = CINEMA
  const cx = (s.x0 + s.x1) / 2
  const stanza = { x0: cx - C.larghezza / 2, x1: cx + C.larghezza / 2, z0: s.z0 - C.profondita, z1: s.z0 }
  const lato = C.poltroneLato * C.poltrona
  const poltrone: Poltrona[] = []
  const arredi: Rettangolo[] = []
  for (let f = 0; f < C.file; f++) {
    const z = stanza.z0 + C.primaFila + f * C.passoFile
    for (const verso of [-1, 1]) {
      const interno = cx + verso * (C.corridoio / 2)
      for (let p = 0; p < C.poltroneLato; p++) poltrone.push({ x: interno + verso * (p + 0.5) * C.poltrona, z, fila: f })
      const esterno = interno + verso * lato
      arredi.push({ x0: Math.min(interno, esterno), x1: Math.max(interno, esterno), z0: z - 40, z1: z + 40 })
    }
  }
  const terza = stanza.z0 + C.primaFila + 2 * C.passoFile
  return {
    ...pianta,
    cinema: {
      stanza,
      porta: { x0: cx - C.porta / 2, x1: cx + C.porta / 2, z: s.z0 },
      schermo: { x: cx, z: stanza.z0, y: C.schermo.daTerra + C.schermo.altezza / 2, ...C.schermo },
      poltrone,
      proiettore: { x: cx, z: stanza.z1, y: 470 },
      posto: { x: cx, z: terza, direzione: 0, inclinazione: 0.03 },
      arredi,
    },
  }
}

// ── La proiezione ───────────────────────────────────────────────────────────

// Il copione, fase per fase: il buio del passaggio (e intanto si entra in
// sala), la sala con le luci basse, le tende che si aprono, il conto alla
// rovescia della pellicola, lo schermo che si allarga. Poi il lettore. Poco
// più di quattro secondi: un rito, non un'attesa.
export type Fase = 'buio' | 'sala' | 'tende' | 'conto' | 'schermo'
export const COPIONE: { fase: Fase; ms: number }[] = [
  { fase: 'buio', ms: 450 },
  { fase: 'sala', ms: 650 },
  { fase: 'tende', ms: 1200 },
  { fase: 'conto', ms: 1200 },
  { fase: 'schermo', ms: 550 },
]
export const DURATA_PROIEZIONE = COPIONE.reduce((n, p) => n + p.ms, 0)

// In che fase si è dopo `ms` millisecondi; 'fine' quando parte il film.
export function faseDopo(ms: number): Fase | 'fine' {
  let t = 0
  for (const p of COPIONE) {
    t += p.ms
    if (ms < t) return p.fase
  }
  return 'fine'
}

// Quando comincia una fase, in millisecondi dall'inizio.
export function inizioDi(fase: Fase): number {
  let t = 0
  for (const p of COPIONE) {
    if (p.fase === fase) return t
    t += p.ms
  }
  return t
}

// Il numero del conto alla rovescia sullo schermo: 3, 2, 1.
export function numeroDelConto(ms: number): number | null {
  const da = inizioDi('conto')
  const passo = COPIONE.find((p) => p.fase === 'conto')!.ms / 3
  if (ms < da || ms >= da + 3 * passo) return null
  return 3 - Math.floor((ms - da) / passo)
}
