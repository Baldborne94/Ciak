import type { VoceStreaming } from './streaming'
import type { TitleFacts } from './types'

// Il tuo anno in videoteca: cosa si è guardato dai propri file in un anno,
// raccontato come un riepilogo di fine anno. Viene tutto da `user_streaming`
// (quando si è finito ogni video, quanto se n'è visto): niente di inventato,
// e i generi solo dai fatti dei titoli già in cache.

export interface RiepilogoAnno {
  anno: number
  film: number
  episodi: number
  ore: number
  serie: { titolo: string; poster: string | null; episodi: number } | null
  mese: { mese: number; finiti: number } | null // mese da 0 a 11
  giornoPiuLungo: { data: string; titoli: number; minuti: number } | null // data AAAA-MM-GG
  genere: { nome: string; titoli: number } | null
  primo: { titolo: string; data: string } | null
  ultimo: { titolo: string; data: string } | null
  locandine: { titolo: string; poster: string }[]
}

// La data del giorno, nel fuso di chi guarda: un film finito a mezzanotte e
// mezza è della notte prima solo per l'orologio di Greenwich.
function giorno(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const annoDi = (iso: string) => new Date(iso).getFullYear()
const eEpisodio = (v: VoceStreaming) => v.media_type === 'tv' || v.episodio !== null
const chiaveTitolo = (v: VoceStreaming) => (v.tmdb_id && v.media_type ? `${v.media_type}-${v.tmdb_id}` : `file-${v.drive_file_id}`)
const nomeDi = (v: VoceStreaming) => v.titolo ?? v.nome_file ?? 'Senza titolo'

// Gli anni in cui si è finito qualcosa, dal più recente.
export function anniConVisioni(righe: VoceStreaming[]): number[] {
  return [...new Set(righe.flatMap((v) => (v.visto_il ? [annoDi(v.visto_il)] : [])))].sort((a, b) => b - a)
}

// I secondi di un video finito: la sua durata, o quanto se n'è visto.
const secondiDi = (v: VoceStreaming) => (v.durata && v.durata > 0 ? v.durata : v.secondi_visti)

export const MAX_LOCANDINE = 12

export function riepilogoAnno(righe: VoceStreaming[], anno: number, fatti: Map<string, TitleFacts> = new Map()): RiepilogoAnno {
  const finiti = righe.filter((v) => v.visto_il && annoDi(v.visto_il) === anno).sort((a, b) => a.visto_il!.localeCompare(b.visto_il!))
  // Le ore: i video finiti quell'anno, e di quelli lasciati a metà ciò che se
  // n'è visto, se l'ultima volta era quell'anno.
  const aMeta = righe.filter((v) => !v.visto_il && v.updated_at && annoDi(v.updated_at) === anno)
  const secondi = finiti.reduce((s, v) => s + secondiDi(v), 0) + aMeta.reduce((s, v) => s + v.secondi_visti, 0)

  const episodi = finiti.filter(eEpisodio)
  const perSerie = new Map<string, { titolo: string; poster: string | null; episodi: number }>()
  for (const v of episodi) {
    const k = chiaveTitolo(v)
    const s = perSerie.get(k) ?? { titolo: nomeDi(v), poster: v.poster_path, episodi: 0 }
    s.episodi++
    perSerie.set(k, s)
  }
  const serie = [...perSerie.values()].sort((a, b) => b.episodi - a.episodi)[0] ?? null

  const perMese = new Map<number, number>()
  for (const v of finiti) perMese.set(new Date(v.visto_il!).getMonth(), (perMese.get(new Date(v.visto_il!).getMonth()) ?? 0) + 1)
  const [meseTop] = [...perMese.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])

  // Il giorno più lungo: quello col più tempo finito davanti allo schermo.
  const perGiorno = new Map<string, { titoli: number; secondi: number }>()
  for (const v of finiti) {
    const g = giorno(v.visto_il!)
    const x = perGiorno.get(g) ?? { titoli: 0, secondi: 0 }
    x.titoli++
    x.secondi += secondiDi(v)
    perGiorno.set(g, x)
  }
  const [giornoTop] = [...perGiorno.entries()].filter(([, x]) => x.titoli > 1).sort((a, b) => b[1].secondi - a[1].secondi || a[0].localeCompare(b[0]))

  // Il genere: per titolo, non per episodio (una serie di cento episodi non
  // vale cento film).
  const titoli = new Map(finiti.map((v) => [chiaveTitolo(v), v]))
  const perGenere = new Map<string, number>()
  for (const k of titoli.keys()) for (const g of fatti.get(k)?.genres ?? []) perGenere.set(g, (perGenere.get(g) ?? 0) + 1)
  const [genereTop] = [...perGenere.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'it'))

  const locandine: RiepilogoAnno['locandine'] = []
  const viste = new Set<string>()
  for (const v of finiti) {
    const k = chiaveTitolo(v)
    if (!v.poster_path || viste.has(k) || locandine.length >= MAX_LOCANDINE) continue
    viste.add(k)
    locandine.push({ titolo: nomeDi(v), poster: v.poster_path })
  }

  const primo = finiti[0]
  const ultimo = finiti[finiti.length - 1]
  return {
    anno,
    film: finiti.length - episodi.length,
    episodi: episodi.length,
    ore: Math.round(secondi / 3600),
    serie,
    mese: meseTop ? { mese: meseTop[0], finiti: meseTop[1] } : null,
    giornoPiuLungo: giornoTop ? { data: giornoTop[0], titoli: giornoTop[1].titoli, minuti: Math.round(giornoTop[1].secondi / 60) } : null,
    genere: genereTop ? { nome: genereTop[0], titoli: genereTop[1] } : null,
    primo: primo ? { titolo: nomeDi(primo), data: giorno(primo.visto_il!) } : null,
    ultimo: ultimo && ultimo !== primo ? { titolo: nomeDi(ultimo), data: giorno(ultimo.visto_il!) } : null,
    locandine,
  }
}
