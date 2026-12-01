import { mescola } from './negozioArredo'
import type { Custodia } from './negozioCustodie'
import type { UserTitle } from './types'

// Il commesso della cineteca: «stasera cosa guardo?», ma solo fra ciò che hai
// sugli scaffali e non hai visto. Non serve l'AI (che ha un tetto al giorno e
// pesca da tutto il catalogo): i candidati sono pochi e tuoi, i gusti li dice
// l'archivio (preferiti e voti), la durata il catalogo. Ogni proposta dice
// perché, come farebbe un commesso vero. Logica pura, coi suoi test.

export type Umore = 'ridere' | 'brividi' | 'emozioni' | 'azione' | 'pensare' | 'leggero'

// I generi di TMDB di ogni umore, per i film e per le serie (che ne hanno di
// loro: «Action & Adventure», «Sci-Fi & Fantasy»).
export const UMORI: { value: Umore; label: string; generi: number[] }[] = [
  { value: 'ridere', label: '😄 Ridere', generi: [35] },
  { value: 'brividi', label: '😱 Brividi', generi: [27, 53, 9648] },
  { value: 'emozioni', label: '🥹 Emozionarmi', generi: [18, 10749] },
  { value: 'azione', label: '💥 Azione', generi: [28, 12, 10759, 10752, 10768] },
  { value: 'pensare', label: '🧠 Pensare', generi: [878, 99, 36, 10765, 9648] },
  { value: 'leggero', label: '🌈 Qualcosa di leggero', generi: [16, 10751, 10762, 14, 35] },
]

export const TEMPI: { minuti: number | null; label: string }[] = [
  { minuti: 30, label: 'Mezz’ora' },
  { minuti: 60, label: 'Un’ora' },
  { minuti: 90, label: 'Un’ora e mezza' },
  { minuti: 120, label: 'Due ore' },
  { minuti: 150, label: 'Due ore e mezza' },
  { minuti: null, label: 'Non ho fretta' },
]

// Qualche minuto di tolleranza: un film di 1h 35m sta in «un'ora e mezza».
const TOLLERANZA = 5

// Quanto ti piace ogni genere, dall'archivio: un preferito conta più di un
// voto alto, un voto alto più di un semplice «visto», un voto basso conta
// contro.
export function pesiGeneri(titoli: Pick<UserTitle, 'genre_ids' | 'is_favorite' | 'personal_rating' | 'status'>[]): Map<number, number> {
  const pesi = new Map<number, number>()
  for (const t of titoli) {
    const voto = t.personal_rating
    const peso = (t.is_favorite ? 3 : 0) + (voto === null ? 0 : voto >= 4 ? 2 : voto >= 3 ? 1 : -1) + (t.status === 'watched' ? 0.5 : 0)
    if (peso === 0) continue
    for (const g of t.genre_ids ?? []) pesi.set(g, (pesi.get(g) ?? 0) + peso)
  }
  return pesi
}

// Le chiavi (`movie-348`, `tv-1396`) di ciò che nell'archivio è segnato come
// visto. Il commesso le salta: un film visto al cinema, o prima che ci fosse
// la videoteca, sullo scaffale risultava «mai visto» e veniva consigliato.
// Un anime o un cartone può essere un film o una serie (vedi tipiDaProvare):
// vale per tutti e due.
export function chiaviViste(titoli: Pick<UserTitle, 'tmdb_id' | 'media_type' | 'status'>[]): Set<string> {
  const viste = new Set<string>()
  for (const t of titoli) {
    if (t.status !== 'watched') continue
    for (const tipo of t.media_type === 'movie' || t.media_type === 'tv' ? [t.media_type] : ['movie', 'tv']) viste.add(`${tipo}-${t.tmdb_id}`)
  }
  return viste
}

// Visto tutto ciò che contiene: un film, una serie finita, tutti i film di un
// cofanetto. Un cofanetto con un film ancora da vedere resta da consigliare.
function vistoNellArchivio(c: Custodia, viste: Set<string>): boolean {
  return c.chiavi.length > 0 && c.chiavi.every((k) => viste.has(k))
}

export interface Proposta {
  custodia: Custodia
  perche: string[]
}

export function durataLeggibile(minuti: number): string {
  const h = Math.floor(minuti / 60)
  const m = minuti % 60
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`
}

// La maratona: più episodi di fila di una serie, o più film di un cofanetto
// (da quello proposto in avanti, quelli non visti), quanti ne stanno nel
// tempo. Almeno due, se no è una serata normale. Senza tempo contato, tutto
// ciò che resta.
export interface Maratona {
  quanti: number
  minuti: number
  // Di un cofanetto, quali film.
  film?: string[]
}

export function maratonaDi(c: Custodia, minuti: number | null): Maratona | null {
  const tetto = minuti === null ? Infinity : minuti + TOLLERANZA
  if (c.tipo === 'serie') {
    const d = c.durata
    const rimasti = c.rimasti ?? 0
    if (!d || rimasti < 2) return null
    const quanti = Math.min(rimasti, Math.floor(tetto / d))
    return quanti >= 2 ? { quanti, minuti: quanti * d } : null
  }
  if (c.tipo === 'cofanetto') {
    const da = Math.max(0, c.dischi.indexOf(c.disco))
    const film: string[] = []
    let somma = 0
    for (let i = da; i < c.dischi.length; i++) {
      const d = c.durate?.[i]
      if (c.dischi[i].stato === 'visto') continue
      if (!d || somma + d > tetto) break
      somma += d
      film.push(c.dischi[i].titolo)
    }
    return film.length >= 2 ? { quanti: film.length, minuti: somma, film } : null
  }
  return null
}

export function consiglia(
  custodie: Custodia[],
  { minuti, umore, maratona = false }: { minuti: number | null; umore: Umore | null; maratona?: boolean },
  pesi: Map<number, number>,
  { nomiGeneri, giorno, viste = new Set() }: { nomiGeneri: Map<number, string>; giorno: string; viste?: Set<string> },
): Proposta[] {
  const generiUmore = umore ? new Set(UMORI.find((u) => u.value === umore)?.generi ?? []) : null
  return (
    custodie
      // Ciò che è da vedere: un film mai visto o a metà, una serie da continuare.
      .filter((c) => c.disco.stato !== 'visto')
      // …e nemmeno nell'archivio: visto altrove è visto lo stesso. Ciò che si è
      // cominciato qui resta, anche se l'archivio lo dice visto (lo si riguarda).
      .filter((c) => c.inCorso !== undefined || c.disco.stato === 'riprendi' || !vistoNellArchivio(c, viste))
      // La maratona: solo ciò che ne fa una nel tempo che si ha.
      .filter((c) => !maratona || maratonaDi(c, minuti) !== null)
      // Senza durata non si sa se ci sta: col tempo contato resta fuori.
      .filter((c) => minuti === null || (!!c.durata && c.durata <= minuti + TOLLERANZA))
      .filter((c) => !generiUmore || c.generi.some((g) => generiUmore.has(g)))
      .map((c) => {
        const gusti = c.generi.map((g) => ({ g, peso: pesi.get(g) ?? 0 })).sort((a, b) => b.peso - a.peso)
        const gusto = gusti.slice(0, 2).reduce((n, x) => n + x.peso, 0)
        // Ciò che si è cominciato viene prima: un commesso vero chiede «l'hai finito?».
        const iniziato = c.inCorso !== undefined || c.disco.stato === 'riprendi'
        const punti = gusto + (iniziato ? 1000 : 0) + mescola(`${giorno}|${c.id}`)
        const perche: string[] = []
        const m = maratona ? maratonaDi(c, minuti) : null
        if (m) perche.push(`Maratona: ${m.film ? m.film.join(', ') : `${m.quanti} episodi${c.disco.episodio ? `, da ${c.disco.episodio}` : ''}`} · ${durataLeggibile(m.minuti)}`)
        if (c.disco.stato === 'riprendi') perche.push(c.disco.episodio ? `Avevi lasciato a metà ${c.disco.episodio}` : 'L’avevi lasciato a metà')
        else if (iniziato && c.disco.episodio) perche.push(`Continui da ${c.disco.episodio}`)
        if (c.tipo === 'cofanetto') perche.push(c.parti ? (c.disco.parte ?? 'Un film in più parti') : `Dal cofanetto, «${c.disco.titolo}»`)
        const preferito = gusti.find((x) => x.peso > 0 && nomiGeneri.has(x.g))
        if (preferito) perche.push(`Ti piace il genere ${nomiGeneri.get(preferito.g)}`)
        if (c.durata && !m) perche.push(`Dura ${durataLeggibile(c.durata)}${c.tipo === 'serie' ? ' a episodio' : ''}`)
        return { custodia: c, perche, punti }
      })
      .sort((a, b) => b.punti - a.punti)
      .map(({ custodia, perche }) => ({ custodia, perche }))
  )
}
