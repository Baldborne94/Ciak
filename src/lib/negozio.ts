import type { Custodia } from './negozioCustodie'
import { sottogenereDi } from './sottogeneri'
import type { SalaCinemaPianta } from './salaCinema'

// Il negozio: la videoteca come una sala di videonoleggio in cui si cammina.
// Qui c'è tutto ciò che non ha bisogno di un browser: in quali scaffali vanno
// le custodie (negozioCustodie.ts), dove stanno gli scaffali nella sala e come
// ci si muove fra loro. Il disegno (src/components/Negozio3D.tsx) si limita a
// mettere in scena.

export * from './negozioCustodie'

// ── Gli scaffali ────────────────────────────────────────────────────────────

// Come si dividono gli scaffali dentro ogni corsia. Le corsie sono sempre le
// schede della videoteca (Film, Serie TV, Anime…): vedi sezioniPer.
export type Reparto = 'genere' | 'sottogenere' | 'decennio' | 'alfabeto' | 'regista' | 'attore'

export const REPARTI: { value: Reparto; label: string }[] = [
  { value: 'genere', label: 'Genere' },
  { value: 'sottogenere', label: 'Sottogenere' },
  { value: 'decennio', label: 'Anno' },
  { value: 'alfabeto', label: 'A–Z' },
  { value: 'regista', label: 'Regista' },
  { value: 'attore', label: 'Attore' },
]

export interface Scaffale {
  nome: string
  custodie: Custodia[]
  // In ordine di titolo (per genere, per sottogenere): sui ripiani le guide
  // delle lettere, e sui moduli dove continua le lettere che tiene.
  perLettera?: boolean
}

const perTitolo = (a: Custodia, b: Custodia) => a.titolo.localeCompare(b.titolo, 'it', { numeric: true, sensitivity: 'base' })
const perAnno = (a: Custodia, b: Custodia) => (a.anno ?? '9999').localeCompare(b.anno ?? '9999') || perTitolo(a, b)
// I film (e i cofanetti) prima delle serie, dentro lo stesso scaffale:
// mescolati, una serie in mezzo ai film si scambia per un film.
const serieDopo = (a: Custodia, b: Custodia) => (a.tipo === 'serie' ? 1 : 0) - (b.tipo === 'serie' ? 1 : 0)
const filmPrima = (ordine: (a: Custodia, b: Custodia) => number) => (a: Custodia, b: Custodia) => serieDopo(a, b) || ordine(a, b)

// «Anni '80» fino al Novecento, «Anni 2010» dopo: come lo si dice.
export function decennio(anno: string | null): string | null {
  const n = anno ? Number(anno.slice(0, 4)) : NaN
  if (!Number.isFinite(n) || n < 1000) return null
  const d = Math.floor(n / 10) * 10
  return d < 2000 ? `Anni '${String(d).slice(2)}` : `Anni ${d}`
}

export function iniziale(titolo: string): string {
  // «L'avventura» sta alla A? No: in videoteca si cerca come si legge, alla L.
  const c = titolo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .charAt(0)
    .toUpperCase()
  return /[A-Z]/.test(c) ? c : '#'
}

// Quanti registi (o attori) hanno uno scaffale loro: gli altri stanno insieme
// in fondo. Uno scaffale a testa per chi ha un film solo farebbe un negozio
// di cento corsie quasi vuote.
export const SCAFFALI_PERSONE = 24

// Gli scaffali per regista o per attore. Ha uno scaffale suo chi ha almeno
// due titoli in videoteca (i più presenti, se sono più del tetto), in ordine
// alfabetico come in un negozio; un titolo sta sotto ognuno dei suoi (un film
// con due attori noti si trova cercando l'uno o l'altro, come in una
// ricerca). Tutto il resto va in «Altri…», in fondo, per nome.
function scaffaliPerPersona(custodie: Custodia[], reparto: 'regista' | 'attore'): Scaffale[] {
  const di = (c: Custodia) => (reparto === 'regista' ? c.registi : c.attori)
  const conta = new Map<string, number>()
  for (const c of custodie) for (const p of new Set(di(c))) conta.set(p, (conta.get(p) ?? 0) + 1)
  const scelti = [...conta.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'it'))
    .slice(0, SCAFFALI_PERSONE)
    .map(([nome]) => nome)
    .sort((a, b) => a.localeCompare(b, 'it'))
  const scaffali: Scaffale[] = scelti.map((nome) => ({ nome, custodie: custodie.filter((c) => di(c).includes(nome)).sort(filmPrima(perAnno)) }))
  const altri = custodie.filter((c) => !di(c).some((p) => scelti.includes(p)))
  if (altri.length > 0) {
    const primo = (c: Custodia) => di(c)[0] ?? '￿'
    scaffali.push({
      nome: reparto === 'regista' ? 'Altri registi' : 'Altri attori',
      custodie: altri.sort((a, b) => serieDopo(a, b) || primo(a).localeCompare(primo(b), 'it') || perAnno(a, b)),
    })
  }
  return scaffali
}

// Gli scaffali di un reparto. Per genere ogni titolo va sotto il suo genere
// principale (il primo di TMDB), una copia sola: in un negozio un film non
// sta in tre corsie, e tre copie farebbero sembrare la videoteca più grande.
//
// Un genere che hanno quasi tutti (Animazione fra gli anime e i cartoni) non
// divide niente: lì si guarda il genere dopo, e lo scaffale «Animazione»
// resta per chi non ne ha altri.
const GENERE_DI_TUTTI = 0.8
// L'animazione invece, dove non ce l'hanno tutti (fra i film, fra le serie),
// è ciò che distingue un titolo prima di tutto: Flow e Fantastic Mr. Fox, per
// TMDB prima d'avventura, finivano accanto a Interstellar. L'ordine dei generi
// di TMDB è quello in cui qualcuno li ha scritti, non il principale.
const ANIMAZIONE = 16
// Fra genere e sottogenere nel nome di uno scaffale: «Horror: Slasher».
export const SOTTO = ': '
export const DA_RICONOSCERE = 'Da riconoscere'

export function scaffaliPer(custodie: Custodia[], reparto: Reparto, nomiGeneri: Map<number, string>): Scaffale[] {
  if (reparto === 'regista' || reparto === 'attore') return scaffaliPerPersona(custodie, reparto)
  const gruppi = new Map<string, Custodia[]>()
  const metti = (nome: string, c: Custodia) => gruppi.set(nome, [...(gruppi.get(nome) ?? []), c])
  const perGenere = reparto === 'genere' || reparto === 'sottogenere'
  const SENZA = reparto === 'decennio' ? 'Anno sconosciuto' : perGenere ? 'Senza genere' : ''
  const conGeneri = custodie.filter((c) => c.generi.some((g) => nomiGeneri.has(g)))
  const conta = new Map<number, number>()
  for (const c of conGeneri) for (const g of new Set(c.generi)) conta.set(g, (conta.get(g) ?? 0) + 1)
  const diTutti = new Set(conGeneri.length >= 3 ? [...conta].filter(([, n]) => n / conGeneri.length >= GENERE_DI_TUTTI).map(([g]) => g) : [])
  for (const c of custodie) {
    if (perGenere) {
      const noti = c.generi.filter((id) => nomiGeneri.has(id))
      const animato = noti.includes(ANIMAZIONE) && !diTutti.has(ANIMAZIONE)
      const g = animato ? ANIMAZIONE : (noti.find((id) => !diTutti.has(id)) ?? noti[0])
      // Senza genere perché TMDB non lo conosce affatto, o perché non ne ha:
      // sono due cose diverse, e la prima si sistema scegliendo il titolo.
      const genere = g !== undefined ? (nomiGeneri.get(g) as string) : c.chiavi.length === 0 ? DA_RICONOSCERE : SENZA
      // Per sottogenere lo scaffale è «Horror: Slasher», dentro il genere
      // principale; chi non ne ha resta nello scaffale del genere.
      const sotto = reparto === 'sottogenere' ? sottogenereDi(c, g) : null
      metti(sotto ? `${genere}${SOTTO}${sotto}` : genere, c)
    } else if (reparto === 'decennio') metti(decennio(c.anno) ?? SENZA, c)
    else metti(iniziale(c.titolo), c)
  }
  const scaffali = [...gruppi.entries()].map(([nome, suoi]) => ({
    nome,
    // Per decennio in ordine d'anno: si passeggia nel tempo.
    custodie: [...suoi].sort(filmPrima(reparto === 'decennio' ? perAnno : perTitolo)),
    perLettera: perGenere,
  }))
  const anni = (s: Scaffale) => s.custodie.map((c) => (c.anno ?? '').slice(0, 4)).sort()[0]
  // Ciò che non si sa classificare in fondo al negozio, «Da riconoscere» per ultimo.
  const inFondo = (n: string) => (n === DA_RICONOSCERE ? 2 : n === SENZA || n === '#' ? 1 : 0)
  return scaffali.sort((a, b) => {
    if (inFondo(a.nome) || inFondo(b.nome)) return inFondo(a.nome) - inFondo(b.nome)
    // Le novità all'ingresso: per anno, i decenni più recenti prima.
    return reparto === 'decennio' ? anni(b).localeCompare(anni(a)) : a.nome.localeCompare(b.nome, 'it')
  })
}

// Una corsia per scheda della videoteca (Film, Serie TV, Anime, Cartoni…),
// nell'ordine della videoteca, e dentro ognuna gli scaffali del reparto
// scelto: così le serie non stanno in mezzo ai film, e un anime si cerca fra
// gli anime.
export interface Sezione {
  nome: string
  scaffali: Scaffale[]
}

export function sezioniPer(custodie: Custodia[], reparto: Reparto, nomiGeneri: Map<number, string>, ordine: string[] = []): Sezione[] {
  const per = new Map<string, Custodia[]>()
  for (const c of custodie) per.set(c.scheda, [...(per.get(c.scheda) ?? []), c])
  const posto = (n: string) => (ordine.includes(n) ? ordine.indexOf(n) : ordine.length)
  return [...per.entries()]
    .sort(([a], [b]) => posto(a) - posto(b) || a.localeCompare(b, 'it'))
    .map(([nome, suoi]) => ({ nome, scaffali: scaffaliPer(suoi, reparto, nomiGeneri) }))
}

// Come si dice in breve cosa c'è in una corsia: «da A a H», «da Azione a
// Thriller». L'elenco intero non ci sta su un cartello, e coi primi quattro e
// «…» le lettere sembravano mancare; con «Azione – Thriller» sembravano due
// generi soli.
// Gli scaffali di ciò che non si sa classificare: non sono un capo
// dell'intervallo («da Animazione a Senza genere» non dice niente).
const IN_FONDO = new Set(['Senza genere', 'Da riconoscere', 'Anno sconosciuto', '#', 'Altri registi', 'Altri attori'])

export function intervallo(scaffali: string[]): string {
  // Per sottogenere il cartello della corsia dice i generi: «da Azione a
  // Western», non «da Azione: Arti marziali a Western: Spaghetti western».
  const tutti = [...new Set(scaffali.map((n) => n.split(SOTTO)[0]))]
  const veri = tutti.filter((n) => !IN_FONDO.has(n))
  const nomi = veri.length > 0 ? veri : tutti
  if (nomi.length <= 2) return nomi.join(' · ')
  return `da ${nomi[0]} a ${nomi[nomi.length - 1]}`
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

// Un pezzo di scaffale su un modulo: le custodie di un reparto, ripiano per
// ripiano. Un modulo ne tiene uno o più: gli scaffali piccoli (un regista con
// due film) ne dividono uno, ognuno sul suo ripiano col suo cartellino,
// invece di lasciarne vuoti tre quarti.
export interface Blocco {
  reparto: string
  // Il primo pezzo del reparto porta il nome; quelli dopo lo ripetono.
  primo: boolean
  righe: Custodia[][]
  // Un reparto in ordine di titolo che prende più moduli: le lettere di
  // questo pezzo («A–F»), come «HORROR A–F» sui cartelli dei negozi. Senza,
  // per trovare Shining fra ottanta horror li si scorreva tutti.
  lettere?: string
  // Le guide sui ripiani: la custodia (per id) davanti alla quale comincia
  // una lettera nuova, e quale.
  guide?: Record<string, string>
}

// Da quanti titoli uno scaffale in ordine di titolo ha le guide delle lettere:
// tutti, tranne quello di un titolo solo. Prima solo i reparti più lunghi di
// un modulo, e il Dramma era l'unico con le lettere: o a tutti o a nessuno.
// Perché su un reparto corto non diventino disordine, le guide sono piccole
// e color carta, come il cartellino (vedi Ripiano).
export const GUIDE_DA = 2

// Le lettere di un pezzo di scaffale: «A–F», o «M» se è una sola. I film
// vengono prima delle serie, che ricominciano dalla A: quelle si dicono a parte.
export function lettereDi(custodie: Custodia[]): string {
  const tratto = (cs: Custodia[]) => {
    const da = iniziale(cs[0].titolo)
    const a = iniziale(cs[cs.length - 1].titolo)
    return da === a ? da : `${da}–${a}`
  }
  const film = custodie.filter((c) => c.tipo !== 'serie')
  const serie = custodie.filter((c) => c.tipo === 'serie')
  if (film.length === 0) return tratto(serie)
  return serie.length === 0 ? tratto(film) : `${tratto(film)}, serie ${tratto(serie)}`
}

// Le guide di uno scaffale: dove comincia ogni lettera, e di nuovo dove
// cominciano le serie.
export function guideDi(custodie: Custodia[]): Record<string, string> {
  const guide: Record<string, string> = {}
  let prima: string | null = null
  let tipo: boolean | null = null
  for (const c of custodie) {
    const l = iniziale(c.titolo)
    const serie = c.tipo === 'serie'
    if (l !== prima || serie !== tipo) guide[c.id] = l
    prima = l
    tipo = serie
  }
  return guide
}

export interface Modulo {
  chiave: string
  sezione: string
  blocchi: Blocco[]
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

// Una corsia, fra due gondole: è di una sezione sola, e il cartello appeso
// all'ingresso dice quale e cosa c'è.
export interface Corsia {
  x: number
  sezione: string
  reparti: string[]
}

export interface Pianta {
  moduli: Modulo[]
  gondole: Rettangolo[]
  corsie: Corsia[]
  stanza: Rettangolo
  // L'arredamento (vedi arredaSala): dove stanno l'espositore e i quadri, e
  // cosa non si attraversa camminando.
  espositore?: { x: number; z: number } | null
  // Lo scaffale degli ultimi arrivi: come l'espositore, davanti alla prima
  // gondola, dall'altra parte della prima corsia.
  novita?: { x: number; z: number } | null
  // «Continua a guardare»: il primo espositore che si incontra entrando.
  continua?: { x: number; z: number } | null
  // La pianta del negozio, appesa alla parete di sinistra appena entrati, al
  // posto del primo quadro: dove trovi cosa.
  tabellone?: { x: number; z: number; larghezza: number } | null
  quadri?: PostoQuadro[]
  arredi?: Rettangolo[]
  // La sala cinema dietro la parete di fondo (vedi salaCinema.ts).
  cinema?: SalaCinemaPianta
}

// Un posto per un quadro: su una parete di lato `verso` 1 guarda a destra
// (parete di sinistra), -1 a sinistra; 0 sulle pareti di fronte. `grande`
// ad altezza d'occhi; più in là in alto, sopra le gondole, dove si vede dalle
// corsie.
export interface PostoQuadro {
  x: number
  z: number
  altezza: number
  // 1 e -1: su una parete di lato; 0: sulla parete dell'ingresso o in fondo.
  verso: 1 | -1 | 0
  grande: boolean
}

// Le custodie di una sezione nei moduli, ripiano per ripiano. Ogni reparto
// comincia su un ripiano nuovo; se non ci sta in quello che resta del modulo
// ma ci starebbe in uno intero, comincia sul modulo dopo, invece di spezzarsi
// in due per poche custodie. Un reparto più lungo di un modulo comincia su un
// modulo nuovo (prima ne lasciava un ripiano in fondo a quello di prima:
// «Dramma #-D» da solo, e il resto altrove) e continua sui successivi.
//
// Con `perLato` (quanti moduli ha un lato di una corsia, vedi disponiNegozio)
// un reparto che sta in un lato intero non si spezza fra due lati: il Dramma
// cominciava in fondo a un lato e continuava dall'altra parte della corsia, e
// non si trovava. Lo spazio che resta in fondo al lato lo prendono i reparti
// piccoli che vengono dopo; se nessuno ci sta, resta vuoto. Un reparto più
// lungo di un lato comincia all'inizio di un lato.
export function riempiModuli(scaffali: Scaffale[], perLato = Infinity): Blocco[][] {
  const R = MISURE.ripiani
  const moduli: Blocco[][] = []
  // I ripiani usati nell'ultimo modulo: R vuol dire «il prossimo ne apre uno».
  let usati: number = R
  const righeDi = (s: Scaffale) =>
    Array.from({ length: Math.max(1, Math.ceil(s.custodie.length / MISURE.colonne)) }, (_, i) => s.custodie.slice(i * MISURE.colonne, (i + 1) * MISURE.colonne))
  const moduliDi = (righe: number) => Math.ceil(righe / R)
  const fineLato = (i: number) => (Number.isFinite(perLato) ? (Math.floor(i / perLato) + 1) * perLato : Infinity)

  function metti(s: Scaffale) {
    const righe = righeDi(s)
    if (righe.length <= R ? R - usati < righe.length : usati > 0) usati = R
    let primo = true
    for (const riga of righe) {
      if (usati === R) {
        moduli.push([])
        usati = 0
      }
      const qui = moduli[moduli.length - 1]
      const ultimo = qui[qui.length - 1]
      if (ultimo && ultimo.reparto === s.nome && !primo) ultimo.righe.push(riga)
      else {
        qui.push({ reparto: s.nome, primo, righe: [riga] })
        primo = false
      }
      usati++
    }
  }

  // Dove finirebbe, messo adesso: l'indice dell'ultimo modulo che prenderebbe.
  function finirebbe(s: Scaffale): number {
    const righe = righeDi(s).length
    if (righe <= R && moduli.length > 0 && R - usati >= righe) return moduli.length - 1
    return moduli.length + moduliDi(righe) - 1
  }

  const daMettere = [...scaffali]
  while (daMettere.length > 0) {
    const s = daMettere.shift() as Scaffale
    const righe = righeDi(s).length
    const inizio = moduli.length // dove comincerebbe un reparto lungo
    const fine = fineLato(inizio === 0 ? 0 : inizio - 1)
    const lungo = righe > R
    // Al confine di un lato: comincia proprio lì, o non si spezza.
    const spezzato = lungo && Number.isFinite(perLato) && inizio % perLato !== 0 && (moduliDi(righe) > perLato || inizio + moduliDi(righe) > fine)
    if (spezzato) {
      // Prima, nello spazio che resta del lato, i reparti dopo che ci stanno.
      for (let i = 0; i < daMettere.length; ) {
        if (finirebbe(daMettere[i]) < fine) metti(daMettere.splice(i, 1)[0])
        else i++
      }
      while (moduli.length < fine) moduli.push([])
      usati = R
    }
    metti(s)
  }
  // Le lettere e le guide, dove lo scaffale è in ordine di titolo.
  for (const s of scaffali) {
    if (!s.perLettera) continue
    const pezzi = moduli.flatMap((m) => m.filter((b) => b.reparto === s.nome))
    const guide = s.custodie.length >= GUIDE_DA ? guideDi(s.custodie) : null
    for (const b of pezzi) {
      if (pezzi.length > 1) b.lettere = lettereDi(b.righe.flat())
      if (guide) b.guide = Object.fromEntries(b.righe.flat().flatMap((c) => (guide[c.id] ? [[c.id, guide[c.id]]] : [])))
    }
  }
  return moduli
}

// Le gondole stanno una accanto all'altra e corrono dall'ingresso verso il
// fondo: entrando si vedono le corsie allungarsi davanti, con gli scaffali ai
// due lati, come in un videonoleggio. Messe di traverso, dall'ingresso si
// vedeva un muro di copertine e nient'altro.
//
// Ogni sezione (Film, Serie TV…) ha le sue corsie: comincia su una corsia
// nuova, e una sezione lunga ne prende più d'una. In una corsia si legge come
// si cammina: il lato sinistro dall'ingresso verso il fondo, poi il destro
// tornando indietro. Con pochi titoli le gondole si accorciano, perché non ci
// sia una corsia piena accanto a una vuota.
export function disponiNegozio(sezioni: Sezione[]): Pianta {
  const M = MISURE
  // Prima senza lati, per sapere quanto sono lunghe le gondole; poi di nuovo,
  // coi lati, perché nessun reparto si spezzi fra un lato e l'altro.
  const prima = sezioni.map((s) => riempiModuli(s.scaffali).length)
  const perLato = Math.min(M.moduliPerLato, Math.max(1, ...prima.map((n) => Math.ceil(n / 2))))
  const perSezione = sezioni.map((s) => ({ nome: s.nome, moduli: riempiModuli(s.scaffali, perLato) })).filter((s) => s.moduli.length > 0)
  const lunghezza = perLato * LARGHEZZA_MODULO + (perLato - 1) * M.stacco
  // Le corsie, sezione dopo sezione: ognuna tiene due lati di moduli.
  const corsieDi = perSezione.flatMap((s) =>
    Array.from({ length: Math.ceil(s.moduli.length / (2 * perLato)) }, (_, i) => ({ sezione: s.nome, moduli: s.moduli.slice(i * 2 * perLato, (i + 1) * 2 * perLato) })),
  )
  const quanteCorsie = Math.max(1, corsieDi.length)
  // Una gondola in più delle corsie: ogni corsia ne ha una per lato.
  const quante = quanteCorsie + 1
  const passo = M.profondita + M.corridoio
  const xGondola = (g: number) => (g - (quante - 1) / 2) * passo
  const zTesta = -M.ingresso
  const moduli: Modulo[] = []
  const corsie: Corsia[] = corsieDi.map((c, i) => {
    c.moduli.forEach((blocchi, j) => {
      // A sinistra (la gondola i, faccia verso destra) dall'ingresso in fondo;
      // a destra (la gondola i + 1, faccia verso sinistra) dal fondo in qua:
      // chi la guarda ha il fondo alla sua sinistra, e legge sempre da sinistra.
      const sinistra = j < perLato
      const posto = sinistra ? j : j - perLato
      const verso: 1 | -1 = sinistra ? 1 : -1
      const dallaTesta = LARGHEZZA_MODULO / 2 + posto * (LARGHEZZA_MODULO + M.stacco)
      moduli.push({
        chiave: `${i}-${j}`,
        sezione: c.sezione,
        blocchi,
        x: xGondola(sinistra ? i : i + 1) + (verso * M.profondita) / 2,
        z: sinistra ? zTesta - dallaTesta : zTesta - lunghezza + dallaTesta,
        verso,
      })
    })
    return {
      x: (xGondola(i) + xGondola(i + 1)) / 2,
      sezione: c.sezione,
      reparti: [...new Set(c.moduli.flatMap((m) => m.map((b) => b.reparto)))],
    }
  })
  const gondole = Array.from({ length: quante }, (_, g): Rettangolo => ({
    x0: xGondola(g) - M.profondita / 2,
    x1: xGondola(g) + M.profondita / 2,
    z0: zTesta - lunghezza,
    z1: zTesta,
  }))
  const stanza = {
    // Ai lati, fra la prima e l'ultima gondola e la parete, mezzo corridoio:
    // lì non c'è niente da guardare, si passa soltanto.
    x0: xGondola(0) - M.profondita / 2 - M.corridoio / 2,
    x1: xGondola(quante - 1) + M.profondita / 2 + M.corridoio / 2,
    z0: zTesta - lunghezza - M.fondo,
    z1: M.ingresso,
  }
  return { moduli, gondole, corsie, stanza }
}

// L'espositore dei consigliati: un modulo basso all'ingresso, davanti alla
// testa della seconda gondola, girato verso chi entra. Lì non chiude nessuna
// corsia (la testa di una gondola è già un punto dove non si passa) e chi
// entra lo vede subito, di fianco alla prima corsia, come i «consigliati dal
// personale» dei videonoleggi.
export const ESPOSITORE = { colonne: 6, ripiani: 2, insegna: 80, piede: 100, profondita: 40, daTesta: 230 } as const
export const ALTEZZA_ESPOSITORE = ESPOSITORE.insegna + ESPOSITORE.ripiani * MISURE.ripiano + ESPOSITORE.piede

// Arreda la sala: l'espositore se ci sono consigliati, i posti per i quadri
// e gli oggetti. I quadri alle pareti di lato, alternati sinistra e destra:
// i primi grandi all'ingresso, ad altezza d'occhi; poi lungo le corsie, in
// alto, sopra le gondole (lì in basso la parete non si vede); poi sulla
// parete dell'ingresso e su quella in fondo, ai lati dell'insegna.
// Niente oggetti sparsi (emoji su gondole, pavimenti, soffitto): erano
// centinaia di piani da ridisegnare a ogni passo, la sala scattava, e
// sembravano soprammobili più che una collezione.
export function arredaSala(
  pianta: Pianta,
  {
    consigliati,
    quadri,
    novita = 0,
    inCorso = 0,
    tabellone = false,
  }: { consigliati: number; quadri: number; novita?: number; inCorso?: number; tabellone?: boolean },
): Pianta {
  const s = pianta.stanza
  const testa = pianta.gondole[0]?.z1 ?? 0
  const fondo = pianta.gondole[0]?.z0 ?? s.z0
  // Gli espositori stanno davanti alle teste delle gondole, e fra l'uno e
  // l'altro si passa. I primi due ai lati dell'ingresso della prima corsia (a
  // destra, poi a sinistra), il terzo alla gondola dopo. In ordine di quanto
  // servono: ciò che si stava guardando, i consigliati, le novità; uno vuoto
  // non prende posto, e se le gondole sono due il terzo resta fuori.
  const davantiAllaGondola = (g: Rettangolo | undefined) => (g ? { x: (g.x0 + g.x1) / 2, z: testa + ESPOSITORE.daTesta } : null)
  const teste = pianta.gondole.length > 1 ? [1, 0, 2].flatMap((i) => davantiAllaGondola(pianta.gondole[i]) ?? []) : []
  let libere = 0
  const posto = (quanti: number) => (quanti > 0 ? (teste[libere++] ?? null) : null)
  const continua = posto(inCorso)
  const espositore = posto(consigliati)
  const scaffaleNovita = posto(novita)
  const arredi: Rettangolo[] = [continua, espositore, scaffaleNovita].flatMap((e) =>
    e ? [{ x0: e.x - LARGHEZZA_MODULO / 2, x1: e.x + LARGHEZZA_MODULO / 2, z0: e.z - ESPOSITORE.profondita / 2, z1: e.z + ESPOSITORE.profondita / 2 }] : [],
  )

  const posti: PostoQuadro[] = []
  const coppia = (z: number, altezza: number, grande: boolean) =>
    posti.push({ x: s.x0, z, altezza, verso: 1, grande }, { x: s.x1, z, altezza, verso: -1, grande })
  for (const z of [s.z1 - 220, testa + 160]) coppia(z, 250, true)
  // La pianta del negozio prende il posto del primo quadro a sinistra: è la
  // parete che si vede appena entrati, e lì si cerca dove andare.
  // Non attaccata alla parete della porta: da lì, girandosi, se ne vedeva
  // solo metà.
  const pannello = tabellone ? { x: s.x0, z: s.z1 - 330, larghezza: Math.min(400, s.z1 - testa - 400) } : null
  if (pannello) posti.shift()
  for (let z = testa - 260; z > fondo + 100; z -= 420) coppia(z, 545, false)
  // Le pareti di fronte: quella dell'ingresso ai lati della porta, quella in
  // fondo ai lati dell'insegna. `verso` 0: guardano lungo z.
  // In fondo solo se la sala è larga: in una stretta coprirebbero l'insegna.
  const larga = s.x1 - s.x0
  for (const frazione of [0.18, 0.82]) {
    posti.push({ x: s.x0 + larga * frazione, z: s.z1, altezza: 260, verso: 0, grande: true })
    if (larga > 1800) posti.push({ x: s.x0 + larga * frazione, z: s.z0, altezza: 260, verso: 0, grande: true })
  }

  return { ...pianta, espositore, novita: scaffaleNovita, continua, tabellone: pannello, arredi, quadri: posti.slice(0, quadri) }
}

// Il modulo dove comincia un reparto di una sezione: è dove porta «Vai al
// reparto».
export function moduloDi(pianta: Pianta, sezione: string, reparto: string): Modulo | undefined {
  return pianta.moduli.find((m) => m.sezione === sezione && m.blocchi.some((b) => b.reparto === reparto && b.primo))
}

// Il modulo che tiene una custodia (per id): è dove porta «Prendilo dalla
// cineteca» dalla scheda di un titolo. Per regista o attore una custodia può
// stare in più reparti: il primo basta.
export function moduloCon(pianta: Pianta, id: string): Modulo | undefined {
  return pianta.moduli.find((m) => m.blocchi.some((b) => b.righe.some((riga) => riga.some((c) => c.id === id))))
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

// Si entra davanti alla prima corsia, guardandola per il lungo: la prima
// cosa che si vede sono gli scaffali che si allontanano, e i cartelli delle
// altre corsie a destra.
export function posaIniziale(pianta: Pianta): Posa {
  return { x: pianta.corsie[0]?.x ?? 0, z: pianta.stanza.z1 - 140, direzione: 0, inclinazione: 0 }
}

function dentro(x: number, z: number, r: Rettangolo, margine: number) {
  return x > r.x0 - margine && x < r.x1 + margine && z > r.z0 - margine && z < r.z1 + margine
}

// Dentro una stanza, lontani dalle pareti.
function inStanza(x: number, z: number, s: Rettangolo) {
  return x > s.x0 + RAGGIO && x < s.x1 - RAGGIO && z > s.z0 + RAGGIO && z < s.z1 - RAGGIO
}

function libero(x: number, z: number, pianta: Pianta) {
  const c = pianta.cinema
  // Nella cineteca, nella sala cinema, o nel varco della porta fra le due
  // (largo quanto la porta meno le spalle, profondo abbastanza da passare).
  const varco = c && x > c.porta.x0 + RAGGIO && x < c.porta.x1 - RAGGIO && Math.abs(z - c.porta.z) < 2 * RAGGIO
  if (!inStanza(x, z, pianta.stanza) && !(c && inStanza(x, z, c.stanza)) && !varco) return false
  const ostacoli = [...pianta.gondole, ...(pianta.arredi ?? []), ...(c?.arredi ?? [])]
  return !ostacoli.some((g) => dentro(x, z, g, RAGGIO))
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

// I comandi non scattano da zero a tutta velocità: ci arrivano in un decimo
// di secondo, e allo stesso modo si fermano. È ciò che toglie gli scatti a
// ogni tasto premuto e lasciato; `dt` in secondi.
const INERZIA = 0.09
export function ammorbidisci(attuale: Comandi, bersaglio: Comandi, dt: number): Comandi {
  const k = 1 - Math.exp(-Math.min(dt, 0.1) / INERZIA)
  const verso = (a: number, b: number) => {
    const v = a + (b - a) * k
    // Vicinissimi al bersaglio ci si arriva, invece di avvicinarsi per sempre.
    return Math.abs(b - v) < 0.01 ? b : v
  }
  return { avanti: verso(attuale.avanti, bersaglio.avanti), lato: verso(attuale.lato, bersaglio.lato), gira: verso(attuale.gira, bersaglio.gira), corsa: bersaglio.corsa }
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
