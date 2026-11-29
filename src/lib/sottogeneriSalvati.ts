import { supabase } from './supabase'

// Il sottogenere scelto a mano per un titolo (user_sottogeneri), per chiave
// composta `movie-603`: vince su quello che Ciak ricava dalle parole chiave di
// TMDB (vedi sottogeneri.ts).

const TABELLA = 'user_sottogeneri'

function client() {
  if (!supabase) throw new Error('Supabase non è configurato.')
  return supabase
}

export async function leggiSottogeneri(userId: string): Promise<Map<string, string>> {
  const { data, error } = await client().from(TABELLA).select('tmdb_id, media_type, sottogenere').eq('user_id', userId)
  if (error) throw new Error(error.message)
  return new Map(((data ?? []) as { tmdb_id: number; media_type: string; sottogenere: string }[]).map((r) => [`${r.media_type}-${r.tmdb_id}`, r.sottogenere]))
}

// `null` torna al sottogenere automatico.
export async function salvaSottogenere(userId: string, chiave: string, sottogenere: string | null): Promise<void> {
  const [mediaType, id] = chiave.split('-')
  const tmdbId = Number(id)
  if ((mediaType !== 'movie' && mediaType !== 'tv') || !Number.isFinite(tmdbId)) throw new Error(`Chiave non valida: ${chiave}`)
  const testo = sottogenere?.trim() ?? ''
  const tabella = client().from(TABELLA)
  const { error } = testo
    ? await tabella.upsert(
        { user_id: userId, tmdb_id: tmdbId, media_type: mediaType, sottogenere: testo, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,tmdb_id,media_type' },
      )
    : await tabella.delete().eq('user_id', userId).eq('tmdb_id', tmdbId).eq('media_type', mediaType)
  if (error) throw new Error(error.message)
}
