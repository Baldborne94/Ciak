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
// dal fondo della sala (negativo) verso l'ingresso (positivo), l'asse x da
// sinistra a destra di chi entra.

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
  moduliPerLato: 4, // al massimo: con pochi titoli le gondole sono più corte
  stacco: 16, // fra due moduli dello stesso lato
  profondita: 90, // lo spessore di una gondola (due lati schiena a schiena)
  corridoio: 470, // la corsia fra due gondole
  ingresso: 420, // dalla porta alla testa delle gondole
  fondo: 380, // dietro le gondole, per passare da una corsia all'altra
  occhi: 220,
} as const

export const PER_MODULO = MISURE.colonne * MISURE.ripiani
export const LARGHEZZA_MODULO = MISURE.colonne * MISURE.passo + 2 * MISURE.bordo
export const ALTEZZA_MODULO = MISURE.base + MISURE.ripiani * MISURE.ripiano + MISURE.insegna
// Da qui un modulo si vede tutto, dal ripiano più basso al cartello.
const DISTANZA_SGUARDO = 400

export interface Modulo {
  chiave: string
  reparto: string
  // Il primo modulo del reparto porta il cartello grande; gli altri lo ripetono.
  primo: boolean
  custodie: Custodia[]
  // Il centro della faccia, sul pavimento, e da che parte guarda: 1 verso
  // destra (x crescente), -1 verso sinistra. Le gondole corrono dall'ingresso
  // al fondo, quindi le loro facce guardano le corsie ai lati.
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

export interface Gondola extends Rettangolo {
  // I reparti che ospita, per il cartello appeso in testa alla gondola.
  reparti: string[]
}

export interface Pianta {
  moduli: Modulo[]
  gondole: Gondola[]
  stanza: Rettangolo
}

// Le gondole stanno una accanto all'altra e corrono dall'ingresso verso il
// fondo: entrando si vedono le corsie allungarsi davanti, con gli scaffali ai
// due lati, come in un videonoleggio. Messe di traverso, dall'ingresso si
// vedeva un muro di copertine e nient'altro.
//
// Ogni reparto comincia su un modulo nuovo, così il suo cartello è suo; un
// reparto lungo continua sul modulo alla destra di chi lo guarda. Si
// riempiono prima le facce che danno sulle corsie fra due gondole, da
// sinistra, e per ultime le due che guardano le pareti: chi entra si trova
// gli scaffali su tutti e due i lati, non una gondola piena e una vuota. Con
// pochi titoli le gondole si accorciano, per lo stesso motivo.
export function disponiNegozio(scaffali: Scaffale[]): Pianta {
  const blocchi = scaffali.flatMap((s) => {
    const n = Math.max(1, Math.ceil(s.custodie.length / PER_MODULO))
    return Array.from({ length: n }, (_, i) => ({ reparto: s.nome, primo: i === 0, custodie: s.custodie.slice(i * PER_MODULO, (i + 1) * PER_MODULO) }))
  })
  const M = MISURE
  const perLato = Math.min(M.moduliPerLato, Math.max(1, Math.ceil(blocchi.length / 2)))
  const lunghezza = perLato * LARGHEZZA_MODULO + (perLato - 1) * M.stacco
  const facce = Math.ceil(blocchi.length / perLato)
  // Almeno due gondole: con una sola non c'è una corsia in cui entrare.
  const quante = Math.max(2, Math.ceil(facce / 2))
  const xGondola = (g: number) => (g - (quante - 1) / 2) * (M.profondita + M.corridoio)
  const zTesta = -M.ingresso
  // Le facce nell'ordine in cui si riempiono: (gondola, verso). Prima quelle
  // interne, poi la prima a sinistra e l'ultima a destra.
  const interne = Array.from({ length: 2 * quante - 2 }, (_, i) => ({ gondola: Math.floor((i + 1) / 2), verso: (i % 2 === 0 ? 1 : -1) as 1 | -1 }))
  const ordine = [...interne, { gondola: 0, verso: -1 as const }, { gondola: quante - 1, verso: 1 as const }]
  const repartiDi = Array.from({ length: quante }, () => new Set<string>())
  const moduli = blocchi.map((b, i): Modulo => {
    const { gondola, verso } = ordine[Math.floor(i / perLato)]
    const dallaTesta = LARGHEZZA_MODULO / 2 + (i % perLato) * (LARGHEZZA_MODULO + M.stacco)
    repartiDi[gondola].add(b.reparto)
    return {
      chiave: `${i}-${b.reparto}`,
      reparto: b.reparto,
      primo: b.primo,
      custodie: b.custodie,
      x: xGondola(gondola) + (verso * M.profondita) / 2,
      // Chi guarda una faccia rivolta a destra ha l'ingresso alla sua
      // sinistra: lì si legge dalla testa verso il fondo. Sull'altra faccia è
      // il contrario, e si parte dal fondo: così si legge sempre da sinistra.
      z: verso === 1 ? zTesta - dallaTesta : zTesta - lunghezza + dallaTesta,
      verso,
    }
  })
  const gondole = Array.from({ length: quante }, (_, g): Gondola => ({
    x0: xGondola(g) - M.profondita / 2,
    x1: xGondola(g) + M.profondita / 2,
    z0: zTesta - lunghezza,
    z1: zTesta,
    reparti: [...repartiDi[g]],
  }))
  const stanza = {
    x0: xGondola(0) - M.profondita / 2 - M.corridoio,
    x1: xGondola(quante - 1) + M.profondita / 2 + M.corridoio,
    z0: zTesta - lunghezza - M.fondo,
    z1: M.ingresso,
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

// Si entra davanti alla corsia più vicina al centro, guardandola per il
// lungo: la prima cosa che si vede sono gli scaffali che si allontanano.
export function posaIniziale(pianta: Pianta): Posa {
  const centri = pianta.gondole.map((g) => (g.x0 + g.x1) / 2)
  const corsie = centri.slice(1).map((c, i) => (c + centri[i]) / 2)
  const x = corsie.length > 0 ? corsie.reduce((m, c) => (Math.abs(c) < Math.abs(m) ? c : m)) : 0
  return { x, z: pianta.stanza.z1 - 140, direzione: 0, inclinazione: 0 }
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
// Si sta in corsia, guardando la faccia: verso sinistra se guarda a destra.
export function davantiA(m: Modulo, distanza = DISTANZA_SGUARDO): Posa {
  return { x: m.x + m.verso * distanza, z: m.z, direzione: (-m.verso * Math.PI) / 2, inclinazione: 0 }
}

// La trasformazione CSS che mette la sala davanti agli occhi: prima si sposta
// il mondo in modo che chi guarda stia nell'origine, poi lo si gira.
// `prospettiva` è quella del contenitore: col translateZ l'occhio coincide
// con il punto di vista del browser.
export function trasformazioneSala(posa: Posa, prospettiva: number): string {
  const r = (n: number) => Math.round(n * 1000) / 1000
  return `translateZ(${r(prospettiva)}px) rotateX(${r(posa.inclinazione)}rad) rotateY(${r(posa.direzione)}rad) translate3d(${r(-posa.x)}px, ${MISURE.occhi}px, ${r(-posa.z)}px)`
}
