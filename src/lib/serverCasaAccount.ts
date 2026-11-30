import { supabase } from './supabase'
import {
  dimenticaJellyfin,
  idDispositivoJellyfin,
  impostaJellyfin,
  leggiJellyfin,
  scollegatoQui,
  type ConfigJellyfin,
} from './jellyfin'

// Il server di casa si collega una volta sola, non una per dispositivo:
// indirizzo e accesso di Jellyfin stanno nell'account (user_server_casa,
// visibile solo a chi lo possiede), e un dispositivo nuovo, entrato in Ciak,
// li trova lì. Prima stavano solo nel browser, e il PC del salotto appena
// installato chiedeva di nuovo utente e password.
//
// Tutti i dispositivi usano lo stesso accesso e lo stesso id di dispositivo:
// per Jellyfin è un dispositivo «Ciak» solo. Ricollegandosi da uno, Jellyfin
// toglie l'accesso vecchio; gli altri, al primo rifiuto, prendono il nuovo
// dall'account (`riprendiDallAccount`).

const TABELLA = 'user_server_casa'

interface Riga {
  url: string
  token: string
  jellyfin_user_id: string
  utente: string
  dispositivo: string | null
}

function client() {
  if (!supabase) throw new Error('Supabase non è configurato.')
  return supabase
}

export async function leggiDallAccount(userId: string): Promise<{ config: ConfigJellyfin; dispositivo: string | null } | null> {
  const { data, error } = await client().from(TABELLA).select('url, token, jellyfin_user_id, utente, dispositivo').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  const r = data as Riga | null
  if (!r?.url || !r.token || !r.jellyfin_user_id) return null
  return { config: { url: r.url, token: r.token, userId: r.jellyfin_user_id, utente: r.utente ?? '' }, dispositivo: r.dispositivo }
}

export async function salvaNellAccount(userId: string, config: ConfigJellyfin): Promise<void> {
  const { error } = await client()
    .from(TABELLA)
    .upsert(
      { user_id: userId, url: config.url, token: config.token, jellyfin_user_id: config.userId, utente: config.utente, dispositivo: idDispositivoJellyfin(), updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    )
  if (error) throw new Error(error.message)
}

export async function togliDallAccount(userId: string): Promise<void> {
  const { error } = await client().from(TABELLA).delete().eq('user_id', userId)
  if (error) throw new Error(error.message)
}

// Un dispositivo entrato in Ciak senza il server di casa: lo prende
// dall'account, se c'è e se qui non lo si è scollegato a mano. Torna se l'ha
// preso.
export async function adottaDallAccount(userId: string): Promise<boolean> {
  if (leggiJellyfin() || scollegatoQui()) return false
  const salvato = await leggiDallAccount(userId)
  if (!salvato) return false
  impostaJellyfin(salvato.config, salvato.dispositivo)
  return true
}

// Il server non riconosce più l'accesso di questo dispositivo. Se l'account
// ne ha uno più nuovo (un altro dispositivo si è ricollegato) si prende
// quello, e si può riprovare; se è lo stesso, non vale più per nessuno e si
// toglie anche dall'account, così gli altri dispositivi non insistono.
export async function riprendiDallAccount(userId: string): Promise<boolean> {
  const scaduto = leggiJellyfin()?.token
  const salvato = await leggiDallAccount(userId)
  if (salvato && salvato.config.token !== scaduto) {
    impostaJellyfin(salvato.config, salvato.dispositivo)
    return true
  }
  dimenticaJellyfin()
  if (salvato) await togliDallAccount(userId)
  return false
}
