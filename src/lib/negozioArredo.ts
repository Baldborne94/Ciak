import { analyzeTaste, type Persona } from './cinephileIdentity'
import type { Custodia } from './negozioCustodie'
import type { UserTitle } from './types'
import { diStagione, MIN_STAGIONE, stagioneDi, type Stagione } from './stagioneCineteca'

// L'arredamento del negozio: ciò che lo fa sembrare di chi lo possiede invece
// che un magazzino. Tutto viene da ciò che l'app sa già di te: i preferiti e
// i voti (i titoli dell'archivio), il profilo cinefilo (la stessa persona del
// Profilo, che dà anche il colore del tema) e il nickname. Niente scelto a
// caso: un negozio «vibrante» con le locandine di qualcun altro non sarebbe
// il tuo.

export interface Quadro {
  titolo: string
  poster: string // percorso TMDB
}

// Il tappeto all'ingresso, secondo che spettatore sei: per chi vive di
// brividi un cerchio esoterico disegnato sul pavimento, per gli altri il
// tappeto rosso. (C'erano anche teschi, candele, piante e pipistrelli
// sparsi per la sala: appesantivano il disegno e non sembravano una
// collezione. Gli oggetti torneranno in una bacheca vera.)
export interface Tema {
  tappeto: 'sigillo' | 'rosso'
}

const TEMI: Record<string, Tema> = { horror: { tappeto: 'sigillo' } }
const TEMA_DEL_NEGOZIO: Tema = { tappeto: 'rosso' }

export interface Arredo {
  // Il nome sull'insegna e sull'espositore; null se non c'è un nickname.
  proprietario: string | null
  persona: Pick<Persona, 'label' | 'tagline' | 'emoji'> | null
  tema: Tema
  // I «consigliati» dell'espositore all'ingresso: custodie vere della
  // videoteca, che si prendono come le altre. In stagione (vedi
  // stagioneCineteca.ts), i titoli della festa.
  consigliati: Custodia[]
  // La festa in corso, se la videoteca ha di che addobbare: l'espositore ne
  // prende il nome, e i neon i colori.
  stagione: Stagione | null
  // Gli ultimi arrivati nella videoteca, dal più recente: lo scaffale delle
  // novità, come all'ingresso di ogni videonoleggio.
  novita: Custodia[]
  // Ciò che si è cominciato e non finito, dal più recente: lo scaffale
  // «Continua a guardare», il primo che si incontra entrando.
  inCorso: Custodia[]
  // I quadri alle pareti: i preferiti di tutto l'archivio, anche quelli che
  // nella videoteca non ci sono. Si guardano e basta.
  quadri: Quadro[]
}

export const MAX_CONSIGLIATI = 12
export const MAX_NOVITA = 12
export const MAX_IN_CORSO = 12
export const MAX_QUADRI = 16

// Un numero da 0 a 1 che dipende solo dal testo (FNV-1a): mescola senza caso.
export function mescola(testo: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < testo.length; i++) {
    h ^= testo.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h / 0x100000000
}

// Quanto conta un titolo per dire chi sei: un preferito più di un voto alto,
// un voto alto più di un semplice «visto». Zero: non dice niente.
function peso(t: Pick<UserTitle, 'is_favorite' | 'personal_rating'>): number {
  return (t.is_favorite ? 10 : 0) + (t.personal_rating ?? 0)
}

// Le chiavi con cui un titolo dell'archivio si ritrova nella videoteca. Anime
// e cartoni nell'archivio non dicono se sono un film o una serie: valgono
// entrambe, gli id sono unici solo dentro un tipo.
function chiaviDi(t: Pick<UserTitle, 'media_type' | 'tmdb_id'>): string[] {
  if (t.media_type === 'movie' || t.media_type === 'tv') return [`${t.media_type}-${t.tmdb_id}`]
  return [`movie-${t.tmdb_id}`, `tv-${t.tmdb_id}`]
}

export function arredoPer({
  custodie,
  titoli,
  nickname,
  giorno = new Date().toISOString().slice(0, 10),
  addobbi = true,
}: {
  custodie: Custodia[]
  titoli: UserTitle[]
  nickname: string | null
  // Il giorno di oggi (AAAA-MM-GG): l'espositore cambia ogni giorno, come nei
  // negozi veri, ma resta lo stesso per tutta la giornata.
  giorno?: string
  // Gli addobbi di stagione (Halloween, Natale): chi li ha spenti nelle
  // Impostazioni tiene tutto l'anno l'espositore dei suoi consigliati.
  addobbi?: boolean
}): Arredo {
  const pesoPer = new Map<string, number>()
  for (const t of titoli) {
    const p = peso(t)
    if (p <= 0) continue
    for (const k of chiaviDi(t)) pesoPer.set(k, Math.max(pesoPer.get(k) ?? 0, p))
  }

  // L'espositore: le custodie della videoteca coi titoli che ami di più. Se
  // non ce n'è nessuna (archivio vuoto, o niente votato), le ultime guardate:
  // un espositore vuoto all'ingresso direbbe solo che manca qualcosa.
  // Fra titoli di pari peso (tutti i preferiti, per esempio) l'ordine cambia
  // col giorno: con l'ordine alfabetico l'espositore mostrava sempre gli
  // stessi dodici, dalla A.
  const ordinate = (lista: Custodia[]) =>
    lista
      .map((c) => ({ c, p: Math.max(0, ...c.chiavi.map((k) => pesoPer.get(k) ?? 0)), r: mescola(`${giorno}|${c.id}`) }))
      .sort((a, b) => b.p - a.p || a.r - b.r)
  const pesate = ordinate(custodie)
    .filter((x) => x.p > 0)
    .map((x) => x.c)
  const viste = custodie.filter((c) => c.dischi.some((d) => d.stato === 'visto'))
  // In stagione, i titoli della festa: prima quelli che ami, poi gli altri,
  // mescolati col giorno.
  const festa = addobbi ? stagioneDi(giorno) : null
  const diFesta = festa ? custodie.filter((c) => diStagione(c, festa)) : []
  const stagione = festa && diFesta.length >= MIN_STAGIONE ? festa : null
  const consigliati = (stagione ? ordinate(diFesta).map((x) => x.c) : pesate.length > 0 ? pesate : viste).slice(0, MAX_CONSIGLIATI)

  // Le novità: ciò che è arrivato dopo il primo giorno della videoteca, dal
  // più recente. Se è arrivato tutto lo stesso giorno (una cartella copiata
  // in blocco) di nuovo non c'è niente, e lo scaffale mostrerebbe dodici
  // titoli a caso.
  const giorni = custodie.flatMap((c) => (c.aggiunto ? [c.aggiunto.slice(0, 10)] : [])).sort()
  const primoGiorno = giorni[0]
  const novita = custodie
    .filter((c) => c.aggiunto && c.aggiunto.slice(0, 10) > primoGiorno)
    .sort((a, b) => (b.aggiunto as string).localeCompare(a.aggiunto as string) || a.titolo.localeCompare(b.titolo, 'it'))
    .slice(0, MAX_NOVITA)

  const inCorso = custodie
    .filter((c) => c.inCorso !== undefined)
    .sort((a, b) => (b.inCorso as string).localeCompare(a.inCorso as string) || a.titolo.localeCompare(b.titolo, 'it'))
    .slice(0, MAX_IN_CORSO)

  // I quadri: i preferiti prima, poi i voti più alti; con la locandina, uno
  // per titolo.
  const visti = new Set<string>()
  const quadri = titoli
    .filter((t) => t.poster_path && peso(t) >= 4)
    .sort((a, b) => peso(b) - peso(a) || a.title.localeCompare(b.title, 'it'))
    .filter((t) => {
      const k = `${t.media_type}-${t.tmdb_id}`
      if (visti.has(k)) return false
      visti.add(k)
      return true
    })
    .slice(0, MAX_QUADRI)
    .map((t) => ({ titolo: t.title, poster: t.poster_path as string }))

  // Il profilo cinefilo, come nel Profilo: finché è «in calibrazione» non dice niente di te.
  const { persona } = analyzeTaste(titoli)
  return {
    proprietario: nickname?.trim() || null,
    persona: persona.id === 'calibrating' ? null : { label: persona.label, tagline: persona.tagline, emoji: persona.emoji },
    tema: TEMI[persona.id] ?? TEMA_DEL_NEGOZIO,
    consigliati,
    stagione,
    novita,
    inCorso,
    quadri,
  }
}
