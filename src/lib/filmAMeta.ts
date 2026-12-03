import { senzaTolti, type Tolti } from './continuaAGuardare'
import { contaComeVisto } from './fineVisione'
import type { VoceStreaming } from './streaming'

// I film della videoteca cominciati e non finiti, per il «Riprendi a guardare»
// della Sala: lì c'erano solo le serie del diario, e un film lasciato a metà
// nel lettore si ritrovava solo entrando nella videoteca. Le soglie sono
// quelle della Cineteca (`statoFilm`): oltre il 2% è cominciato, alla fine o
// segnato visto è finito.
//
// Il ✕ è lo stesso della Cineteca (`ciak:continua-tolti`, per id del file):
// tolto da una parte, sparisce anche dall'altra, e riprenderlo lo rimette in fila.

const INIZIATO = 0.02

export interface FilmAMeta {
  voce: VoceStreaming
  // Quanto se n'è visto, da 0 a 1.
  progresso: number
}

function aMeta(v: VoceStreaming): boolean {
  if (v.media_type !== 'movie' || !v.tmdb_id || v.visto_il) return false
  if (!v.durata || v.posizione / v.durata <= INIZIATO) return false
  return !contaComeVisto(v.posizione, v.durata, v.secondi_visti ?? 0)
}

export function filmAMeta(videoteca: VoceStreaming[], tolti: Tolti): FilmAMeta[] {
  const cominciati = videoteca.filter(aMeta)
  const rimasti = new Set(
    senzaTolti(cominciati.map((v) => ({ id: v.drive_file_id, inCorso: v.updated_at ?? '' })), tolti)
      .filter((c) => c.inCorso !== undefined)
      .map((c) => c.id),
  )
  // Due copie dello stesso film (chiave composta: un film e una serie possono
  // avere lo stesso id) sono un titolo solo: vale quella guardata per ultima.
  const perTitolo = new Map<string, VoceStreaming>()
  for (const v of cominciati) {
    if (!rimasti.has(v.drive_file_id)) continue
    const chiave = `movie-${v.tmdb_id}`
    const prima = perTitolo.get(chiave)
    if (!prima || (v.updated_at ?? '') > (prima.updated_at ?? '')) perTitolo.set(chiave, v)
  }
  return [...perTitolo.values()]
    .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
    .map((voce) => ({ voce, progresso: Math.min(1, voce.posizione / (voce.durata ?? 1)) }))
}
