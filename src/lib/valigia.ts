import { episodioNelDiario } from './videoteca'
import type { VideoFile } from './fileVideo'
import type { VoceStreaming } from './streaming'

// La valigia per i viaggi: la riempie chi parte, scegliendo dalla videoteca
// cosa salvare per guardarlo senza rete. Ciak dice quanto tempo e quanto
// spazio si sta usando rispetto ai giorni, alle ore al giorno e al posto sul
// dispositivo, e propone dei suggerimenti (ciò che si sta guardando, i «da
// vedere»), che entrano solo se li si aggiunge. Prima li metteva da solo, e
// la valigia era piena di cose che non si erano scelte.

export interface VideoValigia {
  id: string
  titolo: string
  motivo: string
  byte: number // stimati, se il file non lo dice (vedi `stimato`)
  stimato: boolean
  minuti: number
  // Gli episodi di una serie stanno insieme: se uno non ci sta, i successivi
  // nemmeno (vederli saltandone uno non ha senso).
  serie: string | null
}

// Quanto pesa un'ora di video quando il file non lo dice (il server di casa
// che converte): un MP4 1080p da circa 3 Mbps.
export const BYTE_PER_ORA = 1.5 * 1024 ** 3
// Quanto dura quando nessuno lo sa.
export const MINUTI_EPISODIO = 45
export const MINUTI_FILM = 110
// Quanti episodi al più per serie: il resto alla prossima valigia.
export const MAX_EPISODI_SERIE = 12
// Un po' di spazio resta libero: il browser non concede fino all'ultimo byte.
export const MARGINE_SPAZIO = 0.9

interface Ingressi {
  video: VideoFile[]
  archivio: Map<string, VoceStreaming>
  vistiNelDiario: Map<string, string>
  // Le chiavi TMDB dei titoli «da vedere» dell'archivio (`movie-348`).
  daVedere: Set<string>
  // Gli id dei video già salvati in Ciak.
  salvati: Set<string>
}

const minutiDi = (v: VoceStreaming | undefined, ripiego: number) => (v?.durata ? Math.round(v.durata / 60) : ripiego)
const pesoDi = (f: VideoFile, minuti: number) => (f.size && f.size > 0 ? { byte: f.size, stimato: false } : { byte: Math.round((minuti / 60) * BYTE_PER_ORA), stimato: true })
const ordine = (v: VoceStreaming) => (v.stagione ?? 0) * 10_000 + (v.episodio ?? 0)

export function candidatiValigia({ video, archivio, vistiNelDiario, daVedere, salvati }: Ingressi): VideoValigia[] {
  const visto = (v: VoceStreaming) => !!v.visto_il || (v.media_type === 'tv' && !!v.tmdb_id && v.stagione != null && v.episodio != null && vistiNelDiario.has(episodioNelDiario(v.tmdb_id, v.stagione, v.episodio)))
  const conVoce = video.flatMap((f) => {
    const v = archivio.get(f.id)
    return v ? [{ f, v }] : []
  })

  // Le serie cominciate: gli episodi dopo l'ultimo visto, dalla serie
  // guardata più di recente.
  const perSerie = new Map<number, { f: VideoFile; v: VoceStreaming }[]>()
  for (const x of conVoce) {
    if (x.v.media_type !== 'tv' || !x.v.tmdb_id || x.v.episodio == null) continue
    perSerie.set(x.v.tmdb_id, [...(perSerie.get(x.v.tmdb_id) ?? []), x])
  }
  const serie = [...perSerie.values()]
    .map((episodi) => {
      const ordinati = [...episodi].sort((a, b) => ordine(a.v) - ordine(b.v))
      const ultimoVisto = ordinati.reduce((u, x, i) => (visto(x.v) ? i : u), -1)
      const quando = Math.max(0, ...ordinati.map((x) => Date.parse(x.v.visto_il ?? x.v.updated_at ?? '') || 0))
      return { prossimi: ultimoVisto < 0 ? [] : ordinati.slice(ultimoVisto + 1).filter((x) => !visto(x.v)), quando }
    })
    .filter((s) => s.prossimi.length > 0)
    .sort((a, b) => b.quando - a.quando)
  const episodi = serie.flatMap((s) =>
    s.prossimi.slice(0, MAX_EPISODI_SERIE).map(({ f, v }) => {
      const minuti = minutiDi(v, MINUTI_EPISODIO)
      return {
        id: f.id,
        titolo: `${v.titolo} · S${v.stagione}E${v.episodio}`,
        motivo: 'La serie che stai guardando',
        minuti,
        serie: `tv-${v.tmdb_id}`,
        ...pesoDi(f, minuti),
      }
    }),
  )

  const film = (filtro: (v: VoceStreaming) => boolean, motivo: string) =>
    conVoce
      .filter(({ v }) => v.media_type === 'movie' && !visto(v) && filtro(v))
      .map(({ f, v }) => {
        const minuti = minutiDi(v, MINUTI_FILM)
        return { id: f.id, titolo: v.titolo ?? f.name, motivo, minuti, serie: null, ...pesoDi(f, minuti) }
      })
  const aMeta = film((v) => v.posizione > 60, 'Lasciato a metà')
  const daVedereNellaVideoteca = film((v) => v.posizione <= 60 && !!v.tmdb_id && daVedere.has(`movie-${v.tmdb_id}`), 'Nella tua lista «da vedere»')

  const visti = new Set<string>()
  return [...aMeta, ...episodi, ...daVedereNellaVideoteca].filter((c) => {
    if (salvati.has(c.id) || visti.has(c.id)) return false
    visti.add(c.id)
    return true
  })
}

// Tutto ciò che si può mettere in valigia: ogni video della videoteca
// riconosciuto o no, tranne ciò che è già salvato. In ordine di titolo, gli
// episodi in ordine di stagione ed episodio.
export function videoDellaValigia({ video, archivio, salvati }: Pick<Ingressi, 'video' | 'archivio' | 'salvati'>): VideoValigia[] {
  return video
    .filter((f) => !salvati.has(f.id))
    .map((f) => {
      const v = archivio.get(f.id)
      const episodio = v?.media_type === 'tv' && v.stagione != null && v.episodio != null
      const minuti = minutiDi(v, episodio ? MINUTI_EPISODIO : MINUTI_FILM)
      const voce: VideoValigia = {
        id: f.id,
        titolo: episodio ? `${v.titolo} · S${v.stagione}E${v.episodio}` : (v?.titolo ?? f.name),
        motivo: episodio ? 'Episodio' : v?.titolo ? 'Film' : 'Nella videoteca',
        minuti,
        serie: episodio && v.tmdb_id ? `tv-${v.tmdb_id}` : null,
        ...pesoDi(f, minuti),
      }
      return { voce, n: v ? ordine(v) : 0, chiave: episodio ? (v.titolo ?? '') : voce.titolo }
    })
    .sort((a, b) => a.chiave.localeCompare(b.chiave, 'it') || a.n - b.n || a.voce.titolo.localeCompare(b.voce.titolo, 'it'))
    .map((x) => x.voce)
}

export function totaleValigia(scelti: VideoValigia[]): { byte: number; minuti: number } {
  return scelti.reduce((t, v) => ({ byte: t.byte + v.byte, minuti: t.minuti + v.minuti }), { byte: 0, minuti: 0 })
}

// Lo spazio che si può davvero usare: il browser non concede fino all'ultimo byte.
export const spazioUtile = (byteLiberi: number) => byteLiberi * MARGINE_SPAZIO
