import type { TitleFacts } from './types'
import type { CountItem } from './stats'

// Le Statistiche dicevano *quanto* e *cosa*, quasi mai *quando*: il diario sa
// le date di ogni visione e gli episodi spuntati le loro, ma finivano solo nel
// grafico dei mesi. Qui diventano quattro racconti: i giorni di fila, il
// confronto onesto con l'anno prima, le scoperte dell'anno e i generi che
// stanno salendo. Logica pura, con «oggi» passato da fuori: un test che usa la
// data vera è verde solo nel giorno in cui lo si scrive.

// Una chiave è quella dei fatti in cache (`factsKey`: `movie-603`, `tv-1396`):
// gli id TMDB sono unici solo dentro un tipo.
export interface VoceDiario {
  chiave: string
  giorno: string // YYYY-MM-DD
  voto: number | null
  film: boolean // un film dura `runtime`; una serie nel diario non si sa quanto
}

export interface EpisodioDatato {
  chiave: string // `tv-<id>`
  giorno: string // YYYY-MM-DD, già riportato al giorno locale
}

// I titoli segnati «Visto»: col giorno se lo si sa. Senza giorno sono visti
// «prima», chissà quando: non possono essere una scoperta di quest'anno.
export interface TitoloVisto {
  chiave: string
  giorno: string | null
}

export interface DatiTempo {
  diario: VoceDiario[]
  episodi: EpisodioDatato[]
  visti: TitoloVisto[]
}

const GIORNO = /^\d{4}-\d{2}-\d{2}$/
const valido = (g: string | null | undefined): g is string => !!g && GIORNO.test(g)

// Il giorno locale di una data, nello stesso formato del diario. Non
// toISOString: alle 23 di sera in Italia sarebbe già domani.
export function giornoLocale(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const g = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${g}`
}

// I giorni come numeri interi (UTC): la differenza fra due giorni non risente
// dell'ora legale, che con le date locali fa durare un giorno 23 o 25 ore.
const numeroGiorno = (g: string) =>
  Date.UTC(Number(g.slice(0, 4)), Number(g.slice(5, 7)) - 1, Number(g.slice(8, 10))) / 86_400_000

// ─── I giorni di fila ────────────────────────────────────────────────────────

export interface Fila {
  giorni: number
  dal: string
  al: string
}

export interface GiorniDiFila {
  record: Fila | null
  // La fila ancora aperta: conta se l'ultima visione è di oggi o di ieri (la
  // serie non si spezza solo perché oggi è ancora mattina).
  attuale: Fila | null
}

export function giorniDiFila(giorni: string[], oggi: Date): GiorniDiFila {
  const oggiG = giornoLocale(oggi)
  // Un giorno nel futuro (una data sbagliata nel diario) non allunga niente.
  const numeri = [...new Set(giorni.filter((g) => valido(g) && g <= oggiG))].sort().map((g) => ({ g, n: numeroGiorno(g) }))
  if (numeri.length === 0) return { record: null, attuale: null }

  let record: Fila | null = null
  let inizio = numeri[0]
  for (let i = 1; i <= numeri.length; i++) {
    const continua = i < numeri.length && numeri[i].n === numeri[i - 1].n + 1
    if (continua) continue
    const fila = { giorni: numeri[i - 1].n - inizio.n + 1, dal: inizio.g, al: numeri[i - 1].g }
    // A pari lunghezza vince la più recente: è quella che si ricorda.
    if (!record || fila.giorni >= record.giorni) record = fila
    if (i < numeri.length) inizio = numeri[i]
  }

  const ultima = numeri[numeri.length - 1]
  const distanza = numeroGiorno(oggiG) - ultima.n
  let attuale: Fila | null = null
  if (distanza <= 1) {
    let j = numeri.length - 1
    while (j > 0 && numeri[j - 1].n === numeri[j].n - 1) j--
    attuale = { giorni: ultima.n - numeri[j].n + 1, dal: numeri[j].g, al: ultima.g }
  }
  return { record, attuale }
}

// ─── Rispetto all'anno prima ─────────────────────────────────────────────────

export interface Periodo {
  anno: number
  visioni: number // voci del diario
  episodi: number
  ore: number | null // null: non si sa la durata di abbastanza visioni
  votoMedio: number | null // non arrotondato: la differenza si calcola sul vero
}

export interface ConfrontoAnni {
  finoAl: string // MM-DD: entrambi gli anni si fermano a questo giorno
  quest: Periodo
  prima: Periodo
}

// Le ore si confrontano solo se si sa quanto è durata quasi ogni visione:
// con metà dei film ancora da leggere, «+40 ore» direbbe solo quanti titoli
// TMDB ha già risposto.
export const COPERTURA_ORE = 0.9

function periodo(dati: DatiTempo, fatti: Map<string, TitleFacts>, anno: number, finoAl: string): Periodo {
  const dentro = (g: string) => valido(g) && g.startsWith(`${anno}-`) && g.slice(5) <= finoAl
  const voci = dati.diario.filter((d) => dentro(d.giorno))
  const episodi = dati.episodi.filter((e) => dentro(e.giorno))

  let minuti = 0
  let daMisurare = 0
  let misurate = 0
  const misura = (chiave: string) => {
    daMisurare++
    const durata = fatti.get(chiave)?.runtime
    if (durata) {
      minuti += durata
      misurate++
    }
  }
  for (const d of voci) if (d.film) misura(d.chiave)
  for (const e of episodi) misura(e.chiave)

  const votate = voci.filter((d) => d.voto != null) as (VoceDiario & { voto: number })[]
  return {
    anno,
    visioni: voci.length,
    episodi: episodi.length,
    ore: daMisurare === 0 ? 0 : misurate / daMisurare >= COPERTURA_ORE ? Math.round(minuti / 60) : null,
    votoMedio: votate.length ? votate.reduce((s, d) => s + d.voto, 0) / votate.length : null,
  }
}

// Quest'anno fino a oggi contro l'anno prima fino allo stesso giorno: a marzo
// l'anno scorso intero vince sempre, e «300 visioni in meno» non direbbe niente.
export function confrontoAnni(dati: DatiTempo, fatti: Map<string, TitleFacts>, oggi: Date): ConfrontoAnni | null {
  const finoAl = giornoLocale(oggi).slice(5)
  const anno = oggi.getFullYear()
  const quest = periodo(dati, fatti, anno, finoAl)
  const prima = periodo(dati, fatti, anno - 1, finoAl)
  const vuoto = (p: Periodo) => p.visioni === 0 && p.episodi === 0
  // Senza niente l'anno prima non c'è confronto: «+12 visioni» rispetto al
  // nulla è solo il totale di quest'anno, che la pagina dice già.
  if (vuoto(prima)) return null
  return { finoAl, quest, prima }
}

export interface Differenza {
  voce: 'visioni' | 'episodi' | 'ore' | 'voto'
  testo: string
  segno: -1 | 0 | 1
}

export function numeroIt(n: number, decimali = 0): string {
  return n.toLocaleString('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali })
}

function conteggio(voce: Differenza['voce'], d: number, uno: string, tanti: string): Differenza {
  const nome = Math.abs(d) === 1 ? uno : tanti
  if (d === 0) return { voce, testo: `stesse ${tanti}`, segno: 0 }
  return d > 0
    ? { voce, testo: `+${numeroIt(d)} ${nome}`, segno: 1 }
    : { voce, testo: `${numeroIt(-d)} ${nome} in meno`, segno: -1 }
}

// Le differenze dette a parole, come le direbbe una persona.
export function differenze(c: ConfrontoAnni): Differenza[] {
  const out: Differenza[] = [conteggio('visioni', c.quest.visioni - c.prima.visioni, 'visione', 'visioni')]
  if (c.quest.episodi > 0 || c.prima.episodi > 0) {
    out.push(conteggio('episodi', c.quest.episodi - c.prima.episodi, 'episodio', 'episodi'))
  }
  if (c.quest.ore != null && c.prima.ore != null && (c.quest.ore > 0 || c.prima.ore > 0)) {
    out.push(conteggio('ore', c.quest.ore - c.prima.ore, 'ora', 'ore'))
  }
  if (c.quest.votoMedio != null && c.prima.votoMedio != null) {
    const d = Math.round((c.quest.votoMedio - c.prima.votoMedio) * 10) / 10
    out.push(
      d === 0
        ? { voce: 'voto', testo: 'voto medio uguale', segno: 0 }
        : { voce: 'voto', testo: `voto medio più ${d > 0 ? 'alto' : 'basso'} di ${numeroIt(Math.abs(d), 1)}`, segno: d > 0 ? 1 : -1 },
    )
  }
  return out
}

// ─── Scoperte ────────────────────────────────────────────────────────────────

export interface Scoperte {
  anno: number
  registi: CountItem[]
  attori: CountItem[]
}

export const MAX_SCOPERTE = 5

// Un regista è una scoperta se quest'anno hai visto qualcosa di suo e niente
// di suo prima. Si conta per titolo, non per visione: tre episodi della stessa
// serie non fanno tre scoperte.
export function scoperte(dati: DatiTempo, fatti: Map<string, TitleFacts>, oggi: Date, max = MAX_SCOPERTE): Scoperte {
  const anno = oggi.getFullYear()
  const inizio = `${anno}-01-01`
  const oggiG = giornoLocale(oggi)
  const visto = new Set<string>() // chiavi viste quest'anno
  const giaPrima = new Set<string>() // chiavi viste prima di quest'anno (o chissà quando)
  const segna = (chiave: string, giorno: string | null) => {
    if (!valido(giorno)) giaPrima.add(chiave)
    else if (giorno < inizio) giaPrima.add(chiave)
    else if (giorno <= oggiG) visto.add(chiave)
  }
  for (const d of dati.diario) segna(d.chiave, d.giorno)
  for (const e of dati.episodi) segna(e.chiave, e.giorno)
  for (const v of dati.visti) segna(v.chiave, v.giorno)

  const conta = (di: (f: TitleFacts) => string[], minimo: number): CountItem[] => {
    const nuovi = new Map<string, number>()
    const vecchi = new Set<string>()
    for (const k of new Set([...visto, ...giaPrima])) {
      const f = fatti.get(k)
      if (!f) continue
      for (const nome of new Set(di(f))) {
        if (giaPrima.has(k)) vecchi.add(nome)
        else nuovi.set(nome, (nuovi.get(nome) ?? 0) + 1)
      }
    }
    return [...nuovi.entries()]
      .filter(([nome, n]) => !vecchi.has(nome) && n >= minimo)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'it'))
      .slice(0, max)
  }

  return {
    anno,
    registi: conta((f) => f.directors, 1),
    // Un attore con un titolo solo è il cast di un film, non una scoperta:
    // cinque nomi a caso dallo stesso titolo riempirebbero la lista.
    attori: conta((f) => f.cast, 2),
  }
}

// ─── Ultimamente ─────────────────────────────────────────────────────────────

export interface GenereInMovimento {
  genere: string
  quotaRecente: number // 0..1, fra i titoli degli ultimi giorni
  quotaSolita: number // 0..1, fra tutti i titoli dell'archivio
}

export interface Ultimamente {
  titoliRecenti: number // titoli degli ultimi giorni coi generi noti
  su: GenereInMovimento[]
  giu: GenereInMovimento[]
}

export const GIORNI_RECENTI = 90
// Le soglie di «significativo»: una differenza di almeno 15 punti, che sia
// anche una volta e mezza la quota solita, su almeno 5 titoli recenti e 3 del
// genere. Sotto, è il rumore di un fine settimana.
export const SCARTO_MINIMO = 0.15
export const RAPPORTO_MINIMO = 1.5
export const MIN_TITOLI_RECENTI = 5
export const MIN_TITOLI_GENERE = 3

export function ultimamente(dati: DatiTempo, fatti: Map<string, TitleFacts>, oggi: Date): Ultimamente | null {
  const oggiN = numeroGiorno(giornoLocale(oggi))
  const tutte = new Set<string>()
  const recenti = new Set<string>()
  const segna = (chiave: string, giorno: string | null) => {
    tutte.add(chiave)
    if (!valido(giorno)) return
    const fa = oggiN - numeroGiorno(giorno)
    if (fa >= 0 && fa < GIORNI_RECENTI) recenti.add(chiave)
  }
  for (const d of dati.diario) segna(d.chiave, d.giorno)
  for (const e of dati.episodi) segna(e.chiave, e.giorno)
  for (const v of dati.visti) segna(v.chiave, v.giorno)

  const generi = (chiavi: Set<string>) => {
    const conta = new Map<string, number>()
    let noti = 0
    for (const k of chiavi) {
      const f = fatti.get(k)
      if (!f || f.genres.length === 0) continue
      noti++
      for (const g of new Set(f.genres)) conta.set(g, (conta.get(g) ?? 0) + 1)
    }
    return { conta, noti }
  }
  const r = generi(recenti)
  const t = generi(tutte)
  if (r.noti < MIN_TITOLI_RECENTI) return null

  const movimenti: (GenereInMovimento & { recenti: number; soliti: number })[] = []
  for (const genere of new Set([...r.conta.keys(), ...t.conta.keys()])) {
    const recentiG = r.conta.get(genere) ?? 0
    const solitiG = t.conta.get(genere) ?? 0
    movimenti.push({ genere, quotaRecente: recentiG / r.noti, quotaSolita: solitiG / t.noti, recenti: recentiG, soliti: solitiG })
  }
  const ordine = (a: GenereInMovimento, b: GenereInMovimento) =>
    Math.abs(b.quotaRecente - b.quotaSolita) - Math.abs(a.quotaRecente - a.quotaSolita) || a.genere.localeCompare(b.genere, 'it')
  const pulito = ({ genere, quotaRecente, quotaSolita }: GenereInMovimento): GenereInMovimento => ({ genere, quotaRecente, quotaSolita })

  const su = movimenti
    .filter((m) => m.recenti >= MIN_TITOLI_GENERE && m.quotaRecente - m.quotaSolita >= SCARTO_MINIMO && m.quotaRecente >= m.quotaSolita * RAPPORTO_MINIMO)
    .sort(ordine)
    .slice(0, 2)
    .map(pulito)
  const giu = movimenti
    .filter((m) => m.soliti >= MIN_TITOLI_GENERE && m.quotaSolita - m.quotaRecente >= SCARTO_MINIMO && m.quotaSolita >= m.quotaRecente * RAPPORTO_MINIMO)
    .sort(ordine)
    .slice(0, 1)
    .map(pulito)
  return { titoliRecenti: r.noti, su, giu }
}

export function fraseGenere(m: GenereInMovimento, verso: 'su' | 'giu'): string {
  return `Ultimamente guardi ${verso === 'su' ? 'più' : 'meno'} ${m.genere.toLowerCase()} del solito`
}

export const percentuale = (q: number) => `${numeroIt(Math.round(q * 100))}%`

// ─── Date a parole ───────────────────────────────────────────────────────────

const MESI = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
]

const parti = (g: string) => ({ a: Number(g.slice(0, 4)), m: Number(g.slice(5, 7)), d: Number(g.slice(8, 10)) })

// Il primo del mese si scrive «1°», come sulle lettere.
const giornoN = (d: number) => (d === 1 ? '1°' : String(d))
// «dall’8», «all’11»: davanti a una vocale l’articolo si elide.
const elide = (d: number) => d === 8 || d === 11
const art = (prep: '' | 'd' | 'a', d: number) =>
  elide(d) ? `${prep === '' ? 'l' : prep === 'd' ? 'dall' : 'all'}’${d}` : `${prep === '' ? 'il' : prep === 'd' ? 'dal' : 'al'} ${giornoN(d)}`

export function dataIt(g: string): string {
  const { a, m, d } = parti(g)
  return `${giornoN(d)} ${MESI[m - 1]} ${a}`
}

// «dal 3 all’8 marzo 2026», senza ripetere ciò che i due estremi hanno in comune.
export function periodoIt(dal: string, al: string): string {
  const x = parti(dal)
  const y = parti(al)
  const fine = `${MESI[y.m - 1]} ${y.a}`
  if (dal === al) return `${art('', x.d)} ${fine}`
  if (x.a === y.a && x.m === y.m) return `${art('d', x.d)} ${art('a', y.d)} ${fine}`
  if (x.a === y.a) return `${art('d', x.d)} ${MESI[x.m - 1]} ${art('a', y.d)} ${fine}`
  return `${art('d', x.d)} ${MESI[x.m - 1]} ${x.a} ${art('a', y.d)} ${fine}`
}

// «30 novembre»: fin dove arriva il confronto fra i due anni.
export function giornoDelMeseIt(mmdd: string): string {
  return `${giornoN(Number(mmdd.slice(3, 5)))} ${MESI[Number(mmdd.slice(0, 2)) - 1]}`
}

// ─── Tutto insieme ───────────────────────────────────────────────────────────

export interface StatsTempo {
  fila: GiorniDiFila
  confronto: ConfrontoAnni | null
  scoperte: Scoperte
  ultimamente: Ultimamente | null
}

export function calcolaStatsTempo(dati: DatiTempo, fatti: Map<string, TitleFacts>, oggi: Date): StatsTempo {
  return {
    // Una visione è una voce del diario o un episodio spuntato: chi guarda
    // una serie una puntata a sera sta facendo una fila anche senza diario.
    fila: giorniDiFila([...dati.diario.map((d) => d.giorno), ...dati.episodi.map((e) => e.giorno)], oggi),
    confronto: confrontoAnni(dati, fatti, oggi),
    scoperte: scoperte(dati, fatti, oggi),
    ultimamente: ultimamente(dati, fatti, oggi),
  }
}
