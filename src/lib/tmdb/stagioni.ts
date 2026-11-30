import { tmdbFetch } from './client'
import type { RawSeason } from './raw'

// Quanti episodi di ogni stagione sono già andati in onda. TMDB conta anche
// quelli annunciati: una stagione in corso ha dieci episodi in elenco e tre
// usciti, e la videoteca li dava per «mancanti» prima che esistessero. Il
// limite è l'ultimo episodio trasmesso (`last_episode_to_air`). Una richiesta
// sola e leggera: le serie della videoteca si controllano tutte.

interface RawSerie {
  seasons?: RawSeason[]
  last_episode_to_air?: { season_number: number; episode_number: number } | null
}

export interface StagioneUscita {
  stagione: number
  episodi: number
}

// Logica pura: le stagioni numerate (la 0 sono gli speciali, senza un conto
// affidabile), coi soli episodi usciti.
export function stagioniUscite(raw: RawSerie): StagioneUscita[] {
  const ultimo = raw.last_episode_to_air
  if (!ultimo) return []
  return (raw.seasons ?? [])
    .filter((s) => s.season_number > 0 && s.season_number <= ultimo.season_number)
    .map((s) => ({
      stagione: s.season_number,
      episodi: s.season_number === ultimo.season_number ? Math.min(s.episode_count ?? 0, ultimo.episode_number) : (s.episode_count ?? 0),
    }))
    .filter((s) => s.episodi > 0)
    .sort((a, b) => a.stagione - b.stagione)
}

export async function getStagioniUscite(tvId: number): Promise<StagioneUscita[]> {
  return stagioniUscite(await tmdbFetch<RawSerie>(`/tv/${tvId}`))
}
