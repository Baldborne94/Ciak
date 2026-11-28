import type { VideotecaComposta } from './elencoVideoteca'
import type { VoceStreaming } from './streaming'
import { episodioIniziato, prossimoDaGuardare, sigla, type GruppoSerie } from './videoteca'
import { contaComeVisto } from './fineVisione'

// Il negozio: la videoteca come una sala di videonoleggio in cui si cammina.
// Qui c'è tutto ciò che non ha bisogno di un browser: quali custodie, in quali
// scaffali, dove stanno gli scaffali nella sala e come ci si muove fra loro.
// Il disegno (src/components/Negozio3D.tsx) si limita a mettere in scena.

// ── Le custodie ─────────────────────────────────────────────────────────────

export interface Custodia {
  // La riga della videoteca: l'id del video per un film, la chiave della serie.
  id: string
  titolo: string
  anno: string | null
  generi: number[]
  poster: string | null // percorso TMDB
  tipo: 'film' | 'serie'
  categoria: string | null // la scheda della videoteca (FILM, SERIE TV, ANIME…)
  // Ciò che fa partire il disco.
  disco: {
    videoId: string
    file: string
    // Il titolo che il lettore mostra, come dalla videoteca.
    titoloLettore: string
    // «S1E3», per le serie: quale episodio c'è sul disco.
    episodio: string | null
    stato: 'nuovo' | 'riprendi' | 'visto'
  }
}

// Iniziato e non finito, con la stessa soglia della riga del film.
function statoFilm(voce: VoceStreaming | undefined): Custodia['disco']['stato'] {
  if (!voce) return 'nuovo'
  if (voce.visto_il || contaComeVisto(voce.posizione, voce.durata, voce.secondi_visti ?? 0)) return 'visto'
  return voce.durata && voce.posizione / voce.durata > 0.02 ? 'riprendi' : 'nuovo'
}

// Sul disco di una serie c'è l'episodio che «▶ Continua» farebbe partire;
// finita la serie, il primo, per riguardarla.
function discoSerie(g: GruppoSerie): Custodia['disco'] {
  const prossimo = prossimoDaGuardare(g.episodi)
  const e = prossimo ?? g.episodi[0]
  const s = sigla(e)
  return {
    videoId: e.id,
    file: e.file,
    titoloLettore: s ? `${g.titolo} · ${s}` : e.nome,
    episodio: s,
    stato: !prossimo ? 'visto' : episodioIniziato(prossimo) ? 'riprendi' : 'nuovo',
  }
}

// Una custodia per film e una per serie. Le saghe in negozio non fanno
// cartella: ogni film ha la sua custodia sullo scaffale, come in un
// videonoleggio, e l'ordine per titolo o per anno li tiene vicini.
export function custodieDaVideoteca(composta: Pick<VideotecaComposta, 'film' | 'serieGruppi' | 'infoDi'>, archivio: Map<string, VoceStreaming>): Custodia[] {
  const film = composta.film.map(({ riga, video }): Custodia => {
    const voce = archivio.get(video.id)
    return {
      id: riga.id,
      titolo: riga.nome,
      anno: riga.anno,
      generi: riga.generi,
      poster: voce?.poster_path ?? null,
      tipo: 'film',
      categoria: video.categoria ?? null,
      disco: { videoId: video.id, file: video.name, titoloLettore: riga.nome, episodio: null, stato: statoFilm(voce) },
    }
  })
  const serie = composta.serieGruppi
    .filter((g) => g.episodi.length > 0)
    .map((g): Custodia => {
      const info = composta.infoDi(g.tmdb)
      return {
        id: g.chiave,
        titolo: g.titolo,
        anno: info.anno,
        generi: info.generi,
        poster: g.posterPath,
        tipo: 'serie',
        categoria: null,
        disco: discoSerie(g),
      }
    })
  return [...film, ...serie]
}

// Ciò che dice il disco: riprendere, guardare o riguardare, e quale episodio.
export function etichettaDisco(c: Custodia): string {
  const verbo = c.disco.stato === 'riprendi' ? 'Riprendi' : c.disco.stato === 'visto' ? 'Riguarda' : 'Guarda'
  return `▶ ${verbo} «${c.titolo}»${c.disco.episodio ? ` · ${c.disco.episodio}` : ''}`
}

// ── Gli scaffali ────────────────────────────────────────────────────────────

export type Reparto = 'genere' | 'decennio' | 'alfabeto' | 'tipo'

export const REPARTI: { value: Reparto; label: string }[] = [
  { value: 'genere', label: 'Genere' },
  { value: 'decennio', label: 'Anno' },
  { value: 'alfabeto', label: 'A–Z' },
  { value: 'tipo', label: 'Film e serie' },
]

export interface Scaffale {
  nome: string
  custodie: Custodia[]
}

const perTitolo = (a: Custodia, b: Custodia) => a.titolo.localeCompare(b.titolo, 'it', { numeric: true, sensitivity: 'base' })

// «Anni '80» fino al Novecento, «Anni 2010» dopo: come lo si dice.
export function decennio(anno: string | null): string | null {
  const n = anno ? Number(anno.slice(0, 4)) : NaN
  if (!Number.isFinite(n) || n < 1000) return null
  const d = Math.floor(n / 10) * 10
  return d < 2000 ? `Anni '${String(d).slice(2)}` : `Anni ${d}`
}

function iniziale(titolo: string): string {
  // «L'avventura» sta alla A? No: in videoteca si cerca come si legge, alla L.
  const c = titolo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .charAt(0)
    .toUpperCase()
  return /[A-Z]/.test(c) ? c : '#'
}

// Gli scaffali di un reparto. Per genere ogni titolo va sotto il suo genere
// principale (il primo di TMDB), una copia sola: in un negozio un film non
// sta in tre corsie, e tre copie farebbero sembrare la videoteca più grande.
export function scaffaliPer(custodie: Custodia[], reparto: Reparto, nomiGeneri: Map<number, string>): Scaffale[] {
  const gruppi = new Map<string, Custodia[]>()
  const metti = (nome: string, c: Custodia) => gruppi.set(nome, [...(gruppi.get(nome) ?? []), c])
  const SENZA = reparto === 'decennio' ? 'Anno sconosciuto' : reparto === 'genere' ? 'Senza genere' : ''
  for (const c of custodie) {
    if (reparto === 'genere') {
      const g = c.generi.find((id) => nomiGeneri.has(id))
      metti(g !== undefined ? (nomiGeneri.get(g) as string) : SENZA, c)
    } else if (reparto === 'decennio') metti(decennio(c.anno) ?? SENZA, c)
    else if (reparto === 'alfabeto') metti(iniziale(c.titolo), c)
    else metti(c.tipo === 'serie' ? 'Serie' : (c.categoria ?? 'Film'), c)
  }
  const scaffali = [...gruppi.entries()].map(([nome, suoi]) => ({
    nome,
    // Per decennio in ordine d'anno: si passeggia nel tempo.
    custodie: [...suoi].sort(reparto === 'decennio' ? (a, b) => (a.anno ?? '').localeCompare(b.anno ?? '') || perTitolo(a, b) : perTitolo),
  }))
  const chiave = (s: Scaffale) => (reparto === 'decennio' ? (s.custodie[0].anno ?? '').slice(0, 4) : s.nome)
  return scaffali.sort((a, b) => {
    // Ciò che non si sa classificare in fondo al negozio.
    if (a.nome === SENZA || a.nome === '#') return 1
    if (b.nome === SENZA || b.nome === '#') return -1
    // Le novità all'ingresso: per anno, i decenni più recenti prima.
    return reparto === 'decennio' ? chiave(b).localeCompare(chiave(a)) : chiave(a).localeCompare(chiave(b), 'it')
  })
}

// ── La sala ─────────────────────────────────────────────────────────────────
// Unità: centimetri, più o meno. La y è l'altezza dal pavimento; l'asse z va
// dal fondo della sala (negativo) verso l'ingresso (positivo).

export const MISURE = {
  custodiaL: 50,
  custodiaA: 72,
  colonne: 6,
  ripiani: 4,
  passo: 62, // da una custodia alla successiva, sullo stesso ripiano
  ripiano: 92, // da un ripiano all'altro
  bordo: 12, // il fianco del modulo
  base: 30, // l'altezza del ripiano più basso
  insegna: 50, // l'altezza del cartello sopra il modulo
  moduliPerLato: 4,
  stacco: 16, // fra due moduli dello stesso lato
  profondita: 60, // lo spessore di una gondola (due lati schiena a schiena)
  corridoio: 500, // fra due gondole
  ingresso: 700, // dall'ingresso alla prima gondola
  fianchi: 320, // lo spazio intorno alle gondole, per girarci attorno
  occhi: 220,
} as const

export const PER_MODULO = MISURE.colonne * MISURE.ripiani
export const LARGHEZZA_MODULO = MISURE.colonne * MISURE.passo + 2 * MISURE.bordo
export const ALTEZZA_MODULO = MISURE.base + MISURE.ripiani * MISURE.ripiano + MISURE.insegna

export interface Modulo {
  chiave: string
  reparto: string
  // Il primo modulo del reparto porta il cartello grande; gli altri lo ripetono.
  primo: boolean
  custodie: Custodia[]
  // Il centro della faccia, sul pavimento, e dove guarda: 1 verso l'ingresso,
  // -1 verso il fondo.
  x: number
  z: number
  verso: 1 | -1
}

export interface Rettangolo {
  x0: number
  x1: number
  z0: number
  z1: number
}

export interface Pianta {
  moduli: Modulo[]
  gondole: Rettangolo[]
  stanza: Rettangolo
}

// I moduli in fila, gondola dopo gondola: il lato verso l'ingresso, poi
// quello verso il fondo, poi la gondola dopo. Ogni reparto comincia su un
// modulo nuovo, così il suo cartello è suo; un reparto lungo continua sul
// modulo accanto, e sul lato di fronte se la fila finisce.
export function disponiNegozio(scaffali: Scaffale[]): Pianta {
  const blocchi = scaffali.flatMap((s) => {
    const n = Math.max(1, Math.ceil(s.custodie.length / PER_MODULO))
    return Array.from({ length: n }, (_, i) => ({ reparto: s.nome, primo: i === 0, custodie: s.custodie.slice(i * PER_MODULO, (i + 1) * PER_MODULO) }))
  })
  const M = MISURE
  const lunghezza = M.moduliPerLato * LARGHEZZA_MODULO + (M.moduliPerLato - 1) * M.stacco
  const facce = Math.ceil(blocchi.length / M.moduliPerLato)
  const file = Math.max(1, Math.ceil(facce / 2))
  const zFila = (f: number) => -(M.ingresso + f * (M.profondita + M.corridoio))
  const moduli = blocchi.map((b, i): Modulo => {
    const faccia = Math.floor(i / M.moduliPerLato)
    const fila = Math.floor(faccia / 2)
    const verso: 1 | -1 = faccia % 2 === 0 ? 1 : -1
    // Sul lato verso il fondo si legge da destra a sinistra di chi entra:
    // per chi ci sta davanti è di nuovo da sinistra a destra.
    const posto = i % M.moduliPerLato
    const daSinistra = -lunghezza / 2 + LARGHEZZA_MODULO / 2 + posto * (LARGHEZZA_MODULO + M.stacco)
    return {
      chiave: `${i}-${b.reparto}`,
      reparto: b.reparto,
      primo: b.primo,
      custodie: b.custodie,
      x: verso === 1 ? daSinistra : -daSinistra,
      z: zFila(fila) + (verso * M.profondita) / 2,
      verso,
    }
  })
  const gondole = Array.from({ length: file }, (_, f) => ({
    x0: -lunghezza / 2,
    x1: lunghezza / 2,
    z0: zFila(f) - M.profondita / 2,
    z1: zFila(f) + M.profondita / 2,
  }))
  const stanza = {
    x0: -lunghezza / 2 - M.fianchi,
    x1: lunghezza / 2 + M.fianchi,
    z0: zFila(file - 1) - M.profondita / 2 - M.corridoio,
    z1: M.ingresso * 0.6,
  }
  return { moduli, gondole, stanza }
}

// ── Camminare ───────────────────────────────────────────────────────────────

// Dove si sta e dove si guarda. `direzione` in radianti: 0 guarda verso il
// fondo (z negativo), crescendo si gira a destra. `inclinazione` > 0 guarda in
// alto.
export interface Posa {
  x: number
  z: number
  direzione: number
  inclinazione: number
}

// Ciò che si tiene premuto: avanti/indietro, di lato, girarsi. Valori fra -1 e 1.
export interface Comandi {
  avanti: number
  lato: number
  gira: number
  corsa?: boolean
}

export const VELOCITA = 320 // cm al secondo, camminando
export const ROTAZIONE = 1.9 // radianti al secondo
const RAGGIO = 35 // nessuno cammina col naso nello scaffale
export const INCLINAZIONE_MAX = 0.6

export function posaIniziale(pianta: Pianta): Posa {
  return { x: 0, z: pianta.stanza.z1 - 120, direzione: 0, inclinazione: 0 }
}

function dentro(x: number, z: number, r: Rettangolo, margine: number) {
  return x > r.x0 - margine && x < r.x1 + margine && z > r.z0 - margine && z < r.z1 + margine
}

function libero(x: number, z: number, pianta: Pianta) {
  const s = pianta.stanza
  if (x < s.x0 + RAGGIO || x > s.x1 - RAGGIO || z < s.z0 + RAGGIO || z > s.z1 - RAGGIO) return false
  return !pianta.gondole.some((g) => dentro(x, z, g, RAGGIO))
}

// Un passo di `dt` secondi. Contro uno scaffale si scivola lungo il fianco
// invece di fermarsi di colpo: si prova lo spostamento intero, poi solo
// quello lungo x, poi solo quello lungo z.
export function muovi(posa: Posa, c: Comandi, dt: number, pianta: Pianta): Posa {
  const passo = Math.min(dt, 0.1) // una scheda tornata in primo piano non teletrasporta
  const direzione = posa.direzione + c.gira * ROTAZIONE * passo
  const v = VELOCITA * (c.corsa ? 2 : 1) * passo
  const sin = Math.sin(direzione)
  const cos = Math.cos(direzione)
  // Avanti è (sin, -cos); a destra è (cos, sin).
  const dx = (c.avanti * sin + c.lato * cos) * v
  const dz = (-c.avanti * cos + c.lato * sin) * v
  let { x, z } = posa
  if (libero(x + dx, z + dz, pianta)) {
    x += dx
    z += dz
  } else if (libero(x + dx, z, pianta)) x += dx
  else if (libero(x, z + dz, pianta)) z += dz
  return { ...posa, x, z, direzione }
}

export function guarda(posa: Posa, dDirezione: number, dInclinazione: number): Posa {
  return {
    ...posa,
    direzione: posa.direzione + dDirezione,
    inclinazione: Math.max(-INCLINAZIONE_MAX, Math.min(INCLINAZIONE_MAX, posa.inclinazione + dInclinazione)),
  }
}

// Davanti a un modulo, a una distanza da cui lo si vede tutto: è dove porta
// «Vai al reparto» e dove si va passando da una custodia all'altra con Tab.
export function davantiA(m: Modulo, distanza = 440): Posa {
  return { x: m.x, z: m.z + m.verso * distanza, direzione: m.verso === 1 ? 0 : Math.PI, inclinazione: 0 }
}

// La trasformazione CSS che mette la sala davanti agli occhi: prima si sposta
// il mondo in modo che chi guarda stia nell'origine, poi lo si gira.
// `prospettiva` è quella del contenitore: col translateZ l'occhio coincide
// con il punto di vista del browser.
export function trasformazioneSala(posa: Posa, prospettiva: number): string {
  const r = (n: number) => Math.round(n * 1000) / 1000
  return `translateZ(${r(prospettiva)}px) rotateX(${r(posa.inclinazione)}rad) rotateY(${r(posa.direzione)}rad) translate3d(${r(-posa.x)}px, ${MISURE.occhi}px, ${r(-posa.z)}px)`
}
