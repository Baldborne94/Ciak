import { analyzeTaste, type Persona } from './cinephileIdentity'
import type { Custodia } from './negozioCustodie'
import type { UserTitle } from './types'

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

export interface Arredo {
  // Il nome sull'insegna e sull'espositore; null se non c'è un nickname.
  proprietario: string | null
  persona: Pick<Persona, 'label' | 'tagline' | 'emoji'> | null
  // I «consigliati» dell'espositore all'ingresso: custodie vere della
  // videoteca, che si prendono come le altre.
  consigliati: Custodia[]
  // I quadri alle pareti: i preferiti di tutto l'archivio, anche quelli che
  // nella videoteca non ci sono. Si guardano e basta.
  quadri: Quadro[]
}

export const MAX_CONSIGLIATI = 12
export const MAX_QUADRI = 8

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
}: {
  custodie: Custodia[]
  titoli: UserTitle[]
  nickname: string | null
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
  const pesate = custodie
    .map((c) => ({ c, p: Math.max(0, ...c.chiavi.map((k) => pesoPer.get(k) ?? 0)) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.c.titolo.localeCompare(b.c.titolo, 'it'))
    .map((x) => x.c)
  const viste = custodie.filter((c) => c.dischi.some((d) => d.stato === 'visto'))
  const consigliati = (pesate.length > 0 ? pesate : viste).slice(0, MAX_CONSIGLIATI)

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
    consigliati,
    quadri,
  }
}
