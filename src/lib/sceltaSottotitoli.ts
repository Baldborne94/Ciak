// Quale sottotitolo mostrare. Si parte con l'inglese, la lingua in cui si
// guarda di solito (scelto da chi usa Ciak); l'italiano resta a un tocco dal
// CC. La scelta (una lingua, o «nessuno») resta da un episodio all'altro e fra
// un film e l'altro: chi la cambia non deve risceglierla ogni volta.
//
// Si ricorda la lingua, non la posizione nell'elenco: in un episodio
// l'italiano è la prima traccia, nel successivo (italiano mancante) la prima
// sarebbe l'inglese.

import { nomeLingua } from './sottotitoli'

// Una chiave nuova, non 'ciak:sottotitoli': lì restava la scelta di quando
// si partiva spenti, e avrebbe tenuto spento chi non aveva mai toccato il CC.
const CHIAVE = 'ciak:sottotitoli-lingua'
const PREDEFINITA = 'en'
const SENZA_LINGUA = 'und'

export interface TracciaConLingua {
  lingua: string | null
  // Cos'è, quando non è la traccia intera: «per non udenti», «solo cartelli».
  tipo?: string | null
}

export function linguaTraccia(t: TracciaConLingua): string {
  return t.lingua ?? SENZA_LINGUA
}

// null: nessun sottotitolo. Mai scelto: l'inglese; «nessuno» si salva come
// stringa vuota, così resta una scelta e non torna l'inglese.
export function leggiLinguaSottotitoli(): string | null {
  try {
    const salvata = localStorage.getItem(CHIAVE)
    return salvata === null ? PREDEFINITA : salvata || null
  } catch {
    return PREDEFINITA
  }
}

export function salvaLinguaSottotitoli(lingua: string | null): void {
  try {
    localStorage.setItem(CHIAVE, lingua ?? '')
  } catch {
    /* storage negato: alla prossima apertura si riparte dall'inglese */
  }
}

// L'indice della traccia da mostrare (-1: nessuna). `preferito` è la traccia
// toccata proprio ora: con due sottotitoli nella stessa lingua vince quella,
// non la prima. Una lingua che in questo video manca vuol dire spenti, non
// un'altra lingua a caso.
export function indiceSottotitolo(tracce: TracciaConLingua[], lingua: string | null, preferito: number | null = null): number {
  if (lingua === null) return -1
  if (preferito !== null && tracce[preferito] && linguaTraccia(tracce[preferito]) === lingua) return preferito
  return tracce.findIndex((t) => linguaTraccia(t) === lingua)
}

// ── La sincronia ────────────────────────────────────────────────────────────
// Una traccia può essere fuori sincrono anche dentro lo stesso file (il video
// che comincia un attimo dopo): di solito di un tanto fisso, che si corregge
// a mano come in VLC. In secondi: in più, le battute arrivano dopo. Si ricorda
// per video, e solo per gli ultimi: localStorage è piccolo.

export const PASSO_SINCRONIA = 0.25
const CHIAVE_SPOSTAMENTI = 'ciak:sottotitoli-spostamento'
const RICORDATI = 300

function spostamenti(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE_SPOSTAMENTI) ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, number>) : {}
  } catch {
    return {}
  }
}

export function leggiSpostamento(videoId: string): number {
  const s = spostamenti()[videoId]
  return typeof s === 'number' && Number.isFinite(s) ? s : 0
}

export function salvaSpostamento(videoId: string, secondi: number): void {
  const tutti = spostamenti()
  // In fondo, così i più vecchi sono i primi a uscire.
  delete tutti[videoId]
  if (secondi !== 0) tutti[videoId] = secondi
  const chiavi = Object.keys(tutti)
  for (const k of chiavi.slice(0, Math.max(0, chiavi.length - RICORDATI))) delete tutti[k]
  try {
    localStorage.setItem(CHIAVE_SPOSTAMENTI, JSON.stringify(tutti))
  } catch {
    /* storage pieno o negato: la sincronia vale per questa visione */
  }
}

export function testoSpostamento(secondi: number): string {
  if (secondi === 0) return 'in sincrono'
  const quanto = Math.abs(secondi).toFixed(2).replace('.', ',')
  return `${secondi > 0 ? 'dopo' : 'prima'} di ${quanto} s`
}

// Lo spostamento scritto a mano, in secondi: «30», «-30», «+1,5», «1.5 s»,
// o a parole, «prima 30» o «dopo 2,5» (prima vuol dire negativo, come in
// `testoSpostamento`). Coi soli pulsanti, trenta secondi erano centoventi
// clic. null se non è un numero, o se è oltre un'ora (un errore di battitura,
// non un sottotitolo di un altro film).
export const SPOSTAMENTO_MASSIMO = 3600
export function spostamentoDaTesto(testo: string): number | null {
  const pulito = testo.trim().toLowerCase().replace(/[−–]/g, '-').replace(/\s*(s|sec|secondi)\.?$/, '').replace(/^di\s+/, '')
  const parole = /^(prima|dopo)\s*(?:di\s+)?(.*)$/.exec(pulito)
  const numero = (parole ? parole[2] : pulito).replace(/\s+/g, '').replace(',', '.')
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(numero)) return null
  if (parole && /^[+-]/.test(numero)) return null
  const valore = Number(numero) * (parole?.[1] === 'prima' ? -1 : 1)
  return Number.isFinite(valore) && Math.abs(valore) <= SPOSTAMENTO_MASSIMO ? valore : null
}

// Lo spostamento com'è scritto nel campo da modificare: col segno, la virgola.
export function spostamentoInCampo(secondi: number): string {
  return secondi === 0 ? '0' : `${secondi > 0 ? '+' : '−'}${Math.abs(secondi).toString().replace('.', ',')}`
}

// ── Quanto sono grandi ──────────────────────────────────────────────────────
// La misura di base segue l'altezza del video (vedi SottotitoliVideo): più
// piccoli nel riquadro della pagina, più grandi a schermo intero. Questa è la
// correzione scelta da chi guarda, una per tutti i video.

export const DIMENSIONI_SOTTOTITOLI = [
  { nome: 'Piccoli', scala: 0.8 },
  { nome: 'Medi', scala: 1 },
  { nome: 'Grandi', scala: 1.25 },
  { nome: 'Molto grandi', scala: 1.5 },
] as const

const CHIAVE_DIMENSIONE = 'ciak:sottotitoli-dimensione'
const DIMENSIONE_BASE = 1

export function leggiDimensioneSottotitoli(): number {
  try {
    const i = Number(localStorage.getItem(CHIAVE_DIMENSIONE) ?? DIMENSIONE_BASE)
    return Number.isInteger(i) && i >= 0 && i < DIMENSIONI_SOTTOTITOLI.length ? i : DIMENSIONE_BASE
  } catch {
    return DIMENSIONE_BASE
  }
}

export function salvaDimensioneSottotitoli(indice: number): void {
  try {
    localStorage.setItem(CHIAVE_DIMENSIONE, String(indice))
  } catch {
    /* storage negato: alla prossima apertura tornano medi */
  }
}

// I nomi nel menu CC: la lingua, e il numero quando due tracce ne hanno una
// sola (due italiani: «Italiano 1», «Italiano 2»).
export function nomiSottotitoli(tracce: TracciaConLingua[]): string[] {
  const nome = (t: TracciaConLingua) => (t.tipo ? `${nomeLingua(t.lingua)} · ${t.tipo}` : nomeLingua(t.lingua))
  return tracce.map((t, i) => (tracce.filter((x) => nome(x) === nome(t)).length > 1 ? `${nome(t)} ${i + 1}` : nome(t)))
}

// La sigla sul pulsante CC: «off», la lingua in due lettere o il numero.
export function siglaSottotitolo(tracce: TracciaConLingua[], scelto: number): string {
  return scelto < 0 ? 'off' : (tracce[scelto]?.lingua?.toUpperCase().slice(0, 2) ?? String(scelto + 1))
}

// La riga sotto il lettore che dice quali sottotitoli ci sono, e se no perché.
export function testoSottotitoli(p: {
  salvati: boolean
  etichette: string[]
  stato: 'cerco' | 'pronti' | 'nessuno' | 'errore'
  messaggio: string | null
}): string {
  if (p.salvati && p.etichette.length === 0) return 'Nessun sottotitolo salvato con il film.'
  // Una ricerca lunga dice perché (Jellyfin che estrae dal file), invece di un «cerco» muto.
  if (p.stato === 'cerco' && !p.salvati) return p.messaggio ?? 'Cerco i sottotitoli…'
  // Le tracce trovate e, se una lingua manca, anche questo: altrimenti chi
  // cerca l'inglese non capisce perché non c'è.
  if (p.etichette.length > 0) return [p.etichette.join(' · '), !p.salvati && p.messaggio].filter(Boolean).join(' · ')
  if (p.stato === 'errore') return `Sottotitoli non disponibili: ${p.messaggio ?? 'errore sconosciuto'}`
  return p.messaggio ?? 'Nessun sottotitolo, né accanto al video né su OpenSubtitles.'
}
