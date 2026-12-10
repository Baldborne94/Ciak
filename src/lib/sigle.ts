import { arrivatoAllaFine } from './streaming'

// Saltare le sigle e passare da soli all'episodio dopo. Nessun dato dice dove
// sta la sigla di un episodio (Netflix usa segnaposti suoi): «⏭ Salta sigla»
// la salta quando la si vede partire, di una durata che si sceglie una volta
// per serie.

// Quasi tutte le sigle degli anime durano un minuto e mezzo.
export const DURATA_SIGLA_PREDEFINITA = 90
// Il pulsante resta nei primi minuti: prima della sigla c'è spesso una scena
// d'apertura, che cambia lunghezza da un episodio all'altro.
const FINESTRA_SIGLA = 6 * 60
// Le durate proposte: da 15 secondi a 2 minuti e mezzo, di 5 in 5.
const DURATE_SIGLA = Array.from({ length: 28 }, (_, i) => 15 + i * 5)
// Il conto alla rovescia prima dell'episodio dopo, a fine episodio.
export const SECONDI_AL_PROSSIMO = 10

// Il riquadro del prossimo episodio, se la sigla finale la si guarda («fino
// alla fine»): dentro i titoli di coda, e mai prima dell'ultimo minuto e
// quaranta. Compariva coi titoli di coda di TheIntroDB, e in Shōgun erano a
// 52:50 di 58:29, con la scena ancora in corso: per minuti copriva l'immagine
// e i sottotitoli. Cento secondi sono la sigla finale di un anime (un minuto e
// mezzo) e, nelle serie, i titoli su sfondo nero; titoli più corti si
// aspettano. Intanto «⏭» nella barra e N portano già all'episodio dopo.
export const SECONDI_CARTELLO_PROSSIMO = 100
export function cartelloProssimo(posizione: number, durata: number | null, inCoda: boolean): boolean {
  return inCoda && !!durata && durata > 0 && durata - posizione <= SECONDI_CARTELLO_PROSSIMO
}

// Senza sapere dove sta la sigla, il pulsante resta nei primi minuti. Se la
// serie ha già il suo punto, solo intorno a quello: a 3:25 di un episodio di
// South Park, con la sigla a 0:04, «Salta sigla» non aveva più senso. Si
// comincia un po' prima, perché la scena d'apertura cambia di qualche secondo.
const ANTICIPO_PULSANTE = 15

export function mostraSaltaSigla(posizione: number, inizio: number | null = null, durata = DURATA_SIGLA_PREDEFINITA): boolean {
  if (inizio === null) return posizione < FINESTRA_SIGLA
  return posizione >= Math.max(0, inizio - ANTICIPO_PULSANTE) && posizione < inizio + durata
}

// Dalla sigla finale in poi (gli stessi ultimi minuti in cui l'episodio conta
// come visto) si propone l'episodio dopo, senza aspettare la fine.
export function inSiglaFinale(posizione: number, durata: number | null): boolean {
  return arrivatoAllaFine(posizione, durata)
}

// Dove saltare: mai oltre la fine, che chiuderebbe l'episodio di colpo.
export function dopoLaSigla(posizione: number, durataSigla: number, durataVideo: number | null): number {
  const arrivo = posizione + durataSigla
  return durataVideo ? Math.min(arrivo, Math.max(0, durataVideo - 1)) : arrivo
}

// La durata della sigla di una serie (chiave `tv-${tmdbId}`). Sta sul
// dispositivo: è una comodità, e una serie senza scelta usa quella di base.
const CHIAVE = 'ciak:durata-sigla:'

export function leggiDurataSigla(serie: string): number {
  try {
    const n = Number(localStorage.getItem(CHIAVE + serie))
    return DURATE_SIGLA.includes(n) ? n : DURATA_SIGLA_PREDEFINITA
  } catch {
    return DURATA_SIGLA_PREDEFINITA
  }
}

export function salvaDurataSigla(serie: string, secondi: number): void {
  try {
    localStorage.setItem(CHIAVE + serie, String(secondi))
  } catch {
    /* storage pieno o negato: resta quella di base */
  }
}

// ── Saltarle da sole ────────────────────────────────────────────────────────
// Due caselle valide per tutte le serie: saltare sempre la sigla iniziale, e
// anche quella finale. Dove stanno lo si impara da chi guarda: il punto in cui
// ha premuto «⏭ Salta sigla» l'ultima volta in quella serie, e quanto mancava
// alla fine quando ha premuto «⏭ Prossimo episodio». La sigla finale, misurata
// dalla fine, cade quasi sempre allo stesso punto; quella iniziale meno,
// perché la scena prima della sigla cambia lunghezza: per questo, saltata da
// sola, si può tornare indietro.

export interface SaltaSigle {
  inizio: boolean
  fine: boolean
}

const CHIAVE_SCELTE = 'ciak:salta-sigle'

export function leggiSaltaSigle(): SaltaSigle {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE_SCELTE) ?? '{}') as Partial<SaltaSigle>
    return { inizio: v.inizio === true, fine: v.fine === true }
  } catch {
    return { inizio: false, fine: false }
  }
}

export function salvaSaltaSigle(scelte: SaltaSigle): void {
  try {
    localStorage.setItem(CHIAVE_SCELTE, JSON.stringify(scelte))
  } catch {
    /* storage negato: le caselle tornano vuote alla prossima apertura */
  }
}

// I punti di una serie, imparati saltando a mano o impostati da chi guarda
// (vedi SigleSerie): dove comincia e dove finisce la sigla iniziale (secondi
// dall'inizio) e dove comincia la sigla finale (secondi prima della fine:
// gli episodi non durano tutti uguale, i titoli di coda sì).
export interface PuntiSigla {
  inizio: number | null
  fine: number | null
  coda: number | null
  // Di quanto sbagliano i tempi esatti di TheIntroDB per i file di questa
  // serie (secondi, negativo se la sigla vera finisce prima): i tempi sono di
  // un'edizione, e il file può averne un'altra. Dal NAS: South Park, sigla
  // «fino a 0:43» che nel file finiva a 0:35, e il salto mangiava 8 secondi
  // di episodio. Lo si corregge una volta e vale per tutti gli episodi.
  scarto?: number | null
}

export const PUNTI_VUOTI: PuntiSigla = { inizio: null, fine: null, coda: null, scarto: null }

const CHIAVE_PUNTI = 'ciak:punti-sigla:'

const numeroValido = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null)

export function leggiPuntiSigla(serie: string): PuntiSigla {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE_PUNTI + serie) ?? '{}') as Record<string, unknown>
    const scarto = typeof v.scarto === 'number' && Number.isFinite(v.scarto) ? v.scarto : null
    return { inizio: numeroValido(v.inizio), fine: numeroValido(v.fine), coda: numeroValido(v.coda), scarto }
  } catch {
    return PUNTI_VUOTI
  }
}

export function salvaPuntiSigla(serie: string, punti: PuntiSigla): void {
  try {
    // Lo scarto si scrive solo se c'è: i punti di sempre restano come erano.
    const { scarto, ...resto } = punti
    localStorage.setItem(CHIAVE_PUNTI + serie, JSON.stringify(scarto ? punti : resto))
  } catch {
    /* storage negato: si impareranno di nuovo */
  }
}

// La sigla iniziale si salta da sola solo passandoci sopra mentre il video
// scorre (un timeupdate arriva ogni quarto di secondo circa): chi riprende un
// episodio già oltre quel punto, o ci torna apposta, non viene rimandato avanti.
const MARGINE_PASSAGGIO = 2

export function inizioSiglaRaggiunto(posizione: number, inizio: number | null): boolean {
  return inizio !== null && posizione >= inizio && posizione < inizio + MARGINE_PASSAGGIO
}

export function codaSiglaRaggiunta(posizione: number, durata: number | null, coda: number | null): boolean {
  return coda !== null && !!durata && durata - posizione <= coda
}

// Quanto manca alla fine, da ricordare come inizio della sigla finale.
export function secondiAllaFine(posizione: number, durata: number | null): number | null {
  return durata ? Math.max(0, Math.round(durata - posizione)) : null
}

// ── Con i tempi esatti dell'episodio (TheIntroDB) ───────────────────────────
// «⏭ Salta sigla» compare solo mentre la sigla c'è davvero: un episodio
// senza sigla non lo mostra, e il salto arriva proprio alla fine della sigla.
export function inSiglaEsatta(posizione: number, sigla: { da: number; a: number }): boolean {
  return posizione >= Math.max(0, sigla.da - 1) && posizione < sigla.a - 1
}

// Quanto dura la sigla iniziale di una serie: dai suoi due punti, se ci sono e
// hanno senso, se no la durata scelta (o quella di base).
export function durataDaPunti(punti: PuntiSigla, base: number): number {
  return punti.inizio !== null && punti.fine !== null && punti.fine > punti.inizio ? punti.fine - punti.inizio : base
}

// Dove arriva «⏭ Salta sigla»: alla fine della sigla, se la si conosce e ci
// si è dentro; se no avanti della sua durata. «Dentro» conta: il punto della
// serie viene da un episodio solo, e la scena prima della sigla cambia
// lunghezza. L'attacco dei giganti aveva imparato la sigla a 1:35; in un
// episodio che la apre subito, premuto a 0:13 portava a 3:05, un minuto e
// mezzo di episodio perso.
export function arrivoSalto(
  posizione: number,
  punti: PuntiSigla,
  durata: number,
  durataVideo: number | null,
  esatta: { da: number; a: number } | null = null,
): number {
  if (esatta && inSiglaEsatta(posizione, esatta)) return esatta.a
  const dentro = punti.inizio === null || posizione >= punti.inizio - ANTICIPO_PULSANTE
  if (!esatta && punti.fine !== null && dentro && posizione < punti.fine) return punti.fine
  return dopoLaSigla(posizione, durata, durataVideo)
}

// Come si vede «⏭ Salta sigla» a questo punto dell'episodio: fisso dove la
// sigla c'è di sicuro (i tempi esatti, o intorno al punto della serie), solo
// toccando lo schermo nel resto dei primi minuti, e mai più avanti. Prima
// fuori dal punto della serie spariva del tutto, anche con la sigla in corso:
// sembrava comparire «quando vuole lui».
export function pulsanteSigla(
  posizione: number,
  { esatta, punti, durata }: { esatta: { da: number; a: number } | null; punti: PuntiSigla; durata: number },
): 'fisso' | 'con-comandi' | null {
  const sicura = esatta ? inSiglaEsatta(posizione, esatta) : punti.inizio !== null && mostraSaltaSigla(posizione, punti.inizio, durata)
  if (sicura) return 'fisso'
  return posizione < FINESTRA_SIGLA ? 'con-comandi' : null
}

// Dove finisce la sigla lo si impara da chi corregge il salto: «Salta sigla»
// va avanti della durata di base (o di quella già imparata), e se subito dopo
// si trascina la barra al punto giusto, quello è la fine della sigla di
// questa serie. Un salto all'indietro fino a dove si era (↩ Rivedi la sigla)
// e un ritorno all'inizio dell'episodio non insegnano niente.
export interface Salto {
  da: number
  a: number
  quando: number // Date.now()
}

const FINESTRA_CORREZIONE_MS = 20_000

export function fineDaCorrezione(salto: Salto | null, posizione: number, ora: number): number | null {
  if (!salto || ora - salto.quando > FINESTRA_CORREZIONE_MS) return null
  if (posizione < salto.da + 5 || posizione > salto.a + 120) return null
  if (Math.abs(posizione - salto.a) < 1) return null
  return Math.round(posizione)
}

// I tempi esatti della sigla di un episodio, corretti dallo scarto della serie
// (vedi PuntiSigla.scarto). La fine resta almeno un secondo dopo l'inizio.
export function conScarto(sigla: { da: number; a: number }, scarto: number | null | undefined): { da: number; a: number } {
  if (!scarto) return sigla
  return { da: sigla.da, a: Math.max(sigla.da + 1, sigla.a + scarto) }
}

// Chi segna dove finisce davvero la sigla («📍 La sigla finisce qui», o la
// barra riportata al punto giusto dopo il salto): coi tempi esatti diventa lo
// scarto della serie rispetto a TheIntroDB, senza la fine imparata della serie.
export function correzioneFine(posizione: number, esatta: { da: number; a: number } | null): Partial<PuntiSigla> {
  const fine = Math.round(posizione)
  return esatta ? { scarto: fine - esatta.a } : { fine }
}
