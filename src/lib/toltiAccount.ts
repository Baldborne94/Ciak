import { supabase } from './supabase'
import type { Tolti } from './continuaAGuardare'

// I titoli tolti da «Continua a guardare», nell'account (user_continua_tolti):
// la stessa scelta su ogni dispositivo. Vedi continuaAGuardare.ts.

const TABELLA = 'user_continua_tolti'

function client() {
  if (!supabase) throw new Error('Supabase non è configurato.')
  return supabase
}

export async function leggiToltiAccount(userId: string): Promise<Tolti> {
  const { data, error } = await client().from(TABELLA).select('chiave, quando').eq('user_id', userId)
  if (error) throw new Error(error.message)
  return Object.fromEntries(((data ?? []) as { chiave: string; quando: string | null }[]).map((r) => [r.chiave, r.quando ?? '']))
}

export async function salvaToltiAccount(userId: string, tolti: Tolti): Promise<void> {
  const righe = Object.entries(tolti).map(([chiave, quando]) => ({ user_id: userId, chiave, quando, updated_at: new Date().toISOString() }))
  if (righe.length === 0) return
  const { error } = await client().from(TABELLA).upsert(righe, { onConflict: 'user_id,chiave' })
  if (error) throw new Error(error.message)
}
