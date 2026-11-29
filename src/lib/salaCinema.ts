import { muovi, type Pianta, type Posa, type Rettangolo } from './negozio'

// La sala cinema della cineteca: dietro la parete di fondo, oltre una porta,
// una sala vera con lo schermo, le tende, le file di poltrone e la cabina del
// proiettore. Si entra camminando, o ci porta il disco: preso un film dalla
// libreria, si entra in sala e si va al proprio posto, il disco va nel lettore
// DVD sotto lo schermo, le luci si abbassano, le tende si aprono, parte il
// conto alla rovescia della pellicola e lo schermo si allarga fino a diventare
// il lettore (a schermo intero). Qui la pianta e il copione, senza browser; il disegno sta in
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
  // Il lettore DVD, su un mobiletto sotto lo schermo: lì va il disco.
  lettore: { x: number; z: number; y: number }
  // Appena dentro la porta, verso lo schermo: da qui il disco porta al posto.
  entrata: Posa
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
      lettore: { x: cx, z: stanza.z0 + 90, y: 64 },
      entrata: { x: cx, z: stanza.z1 - 60, direzione: 0, inclinazione: 0 },
      posto: { x: cx, z: terza, direzione: 0, inclinazione: 0.03 },
      arredi,
    },
  }
}

// ── La proiezione ───────────────────────────────────────────────────────────

// Il copione, fase per fase: il buio del passaggio (intanto ci si gira verso la
// porta della sala e si fa un passo: il viaggio comincia nella cineteca, non
// con uno stacco), poi si entra in sala e si
// cammina lungo il corridoio fino al proprio posto mentre le luci si
// abbassano, il disco va nel lettore DVD (il cassetto esce, il disco ci si
// posa, il cassetto rientra, la spia diventa verde), le tende si aprono, il
// conto alla rovescia della pellicola, lo schermo che si allarga. Poi il
// lettore, già a schermo intero. Sei secondi e mezzo: un rito, non un'attesa.
export type Fase = 'buio' | 'sala' | 'disco' | 'tende' | 'conto' | 'schermo'
export const COPIONE: { fase: Fase; ms: number }[] = [
  { fase: 'buio', ms: 900 },
  { fase: 'sala', ms: 1600 },
  { fase: 'disco', ms: 1500 },
  { fase: 'tende', ms: 1200 },
  { fase: 'conto', ms: 1200 },
  { fase: 'schermo', ms: 550 },
]
export const DURATA_PROIEZIONE = COPIONE.reduce((n, p) => n + p.ms, 0)

// Quanto dura una fase del copione.
export function durataDi(fase: Fase): number {
  return COPIONE.find((p) => p.fase === fase)?.ms ?? 0
}

// Al clic sul disco: girati verso la porta della sala, e un passo verso di lei,
// mentre si fa buio. Il passo è quello della camminata (`muovi`): uno scaffale
// davanti ferma, non si attraversa.
export function versoLaPorta(qui: Posa, pianta: Pianta): Posa {
  const c = pianta.cinema
  if (!c) return qui
  const porta = { x: (c.porta.x0 + c.porta.x1) / 2, z: c.porta.z }
  // «Avanti» è (sin, −cos) della direzione.
  let via: Posa = { ...qui, direzione: Math.atan2(porta.x - qui.x, -(porta.z - qui.z)), inclinazione: 0 }
  for (let i = 0; i < 3; i++) via = muovi(via, { avanti: 1, lato: 0, gira: 0 }, 0.06, pianta)
  return via
}

// Il tragitto dalla porta al posto: dove si è a una frazione `t` (0–1) del
// cammino. Si parte e si arriva piano, come chi cammina; lo sguardo gira dalla
// parte più corta.
export function posaDiViaggio(da: Posa, a: Posa, t: number): Posa {
  const k = Math.min(1, Math.max(0, t))
  const e = k * k * (3 - 2 * k)
  const giro = Math.atan2(Math.sin(a.direzione - da.direzione), Math.cos(a.direzione - da.direzione))
  return {
    x: da.x + (a.x - da.x) * e,
    z: da.z + (a.z - da.z) * e,
    direzione: da.direzione + giro * e,
    inclinazione: da.inclinazione + (a.inclinazione - da.inclinazione) * e,
  }
}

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
