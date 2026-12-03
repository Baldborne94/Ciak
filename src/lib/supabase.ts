import { AuthClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'
import { configurazione } from './configurazione'
import { scriviFacendoPosto } from './spazioLocale'

// Dalla pagina scritta dal server del NAS (in sviluppo, dalla build).
const url = configurazione.supabaseUrl
const anonKey = configurazione.supabaseAnonKey

// We don't throw at import time so the app still boots without credentials —
// the relevant screens surface a themed error instead.
export const isSupabaseConfigured = Boolean(url && anonKey)

// Il client di Supabase montato a mano, con i soli due pezzi che Ciak usa: il
// login (auth-js) e le tabelle (postgrest-js). `createClient` porta con sé
// anche realtime, storage e functions, che il costruttore crea sempre e che
// quindi nessun bundler può togliere: circa un terzo del pacchetto più pesante
// del primo caricamento, per funzioni mai chiamate.
//
// Ciò che conta è identico a `createClient` (supabase-js 2.108, SupabaseClient):
// la chiave della sessione `sb-<progetto>-auth-token` (diversa, chi è già
// entrato si ritroverebbe fuori), le intestazioni, e il token della sessione
// su ogni richiesta alle tabelle, rinnovato da auth-js quando scade. Il resto
// di quel costruttore (realtime, storage) qui non serve.
// Dove auth-js tiene la sessione: localStorage, ma con la precedenza sulle
// copie che Ciak sa rifare. Senza, a spazio finito la sessione restava solo in
// memoria e ricaricando si era fuori (vedi spazioLocale.ts).
const memoriaSessione = {
  getItem: (k: string) => localStorage.getItem(k),
  removeItem: (k: string) => localStorage.removeItem(k),
  setItem: (k: string, v: string) => {
    const tolte = scriviFacendoPosto(localStorage, k, v)
    if (tolte.length > 0) {
      const motivo = new Error(`Spazio del browser finito: per salvare l'accesso ho tolto ${tolte.length} copie da rifare (${tolte.slice(0, 5).join(', ')}${tolte.length > 5 ? '…' : ''}).`)
      // Import dinamico: logFailure scrive su Supabase, che è questo modulo.
      void import('./logFailure').then(({ logFailure }) => logFailure('Spazio del browser')(motivo))
    }
  },
}

export function creaClient(supabaseUrl: string, chiave: string) {
  const base = new URL(supabaseUrl.endsWith('/') ? supabaseUrl : `${supabaseUrl}/`)
  const auth = new AuthClient({
    url: new URL('auth/v1', base).href,
    headers: { Authorization: `Bearer ${chiave}`, apikey: chiave },
    storageKey: `sb-${base.hostname.split('.')[0]}-auth-token`,
    autoRefreshToken: true,
    persistSession: true,
    // Fuori dal browser (i test su node) auth-js tiene la sessione in memoria da sé.
    storage: typeof globalThis.localStorage === 'undefined' ? undefined : memoriaSessione,
    detectSessionInUrl: true,
    flowType: 'implicit',
  })

  const conToken: typeof fetch = async (input, init) => {
    const { data } = await auth.getSession()
    const headers = new Headers(init?.headers)
    if (!headers.has('apikey')) headers.set('apikey', chiave)
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${data.session?.access_token ?? chiave}`)
    return fetch(input, { ...init, headers })
  }
  const rest = new PostgrestClient(new URL('rest/v1', base).href, { fetch: conToken })

  return {
    auth,
    from: rest.from.bind(rest),
    rpc: rest.rpc.bind(rest),
  }
}

export const supabase = url && anonKey ? creaClient(url, anonKey) : null
