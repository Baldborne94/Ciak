// Le chiavi pubbliche dell'app: Supabase (indirizzo e chiave anon), VAPID per
// le notifiche, il tetto quotidiano dell'AI.
//
// Ciak gira solo sul NAS: le scrive il server in index.html (`window.__CIAK__`,
// vedi server/ciak.ts). L'immagine Docker è la stessa per ogni NAS, e cambiare
// una chiave vuol dire riavviare il container, non ricostruire l'app. Supabase
// sta sulla stessa origine dell'app (il server lo inoltra), quindi l'indirizzo
// è quello della pagina.
//
// Le VITE_SUPABASE_… della build valgono solo in sviluppo (`npm run dev`, gli
// E2E). Prima valevano sempre, per Vercel e il Supabase nel cloud: un deploy
// rimasto acceso continuava a scrivere nel database vecchio, e diceva «schema
// da aggiornare» di un database che non si usava più. Una build di produzione
// ora parla solo col server che la serve.

export interface ConfigurazioneCiak {
  monitoraBackup?: boolean
  supabaseUrl?: string
  supabaseAnonKey?: string
  vapidPublicKey?: string
  aiDailyLimit?: number
}

declare global {
  interface Window {
    __CIAK__?: ConfigurazioneCiak
  }
}

export interface Configurazione {
  monitoraBackup?: boolean
  supabaseUrl: string | undefined
  supabaseAnonKey: string | undefined
  vapidPublicKey: string | undefined
  aiDailyLimit: number
}

interface EnvVite {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
  VITE_VAPID_PUBLIC_KEY?: string
  VITE_AI_DAILY_LIMIT?: string
}

export function leggiConfigurazione(
  dalServer: ConfigurazioneCiak | undefined,
  env: EnvVite,
  origine: string | undefined,
  sviluppo = false,
): Configurazione {
  // Quella del server vale solo se porta la chiave: senza, è un NAS ancora da
  // configurare, e mescolarla con le chiavi della build darebbe un indirizzo
  // con la chiave di un altro database.
  if (dalServer?.supabaseAnonKey) {
    return {
      supabaseUrl: dalServer.supabaseUrl || origine,
      monitoraBackup: dalServer.monitoraBackup,
      supabaseAnonKey: dalServer.supabaseAnonKey,
      vapidPublicKey: dalServer.vapidPublicKey ?? env.VITE_VAPID_PUBLIC_KEY,
      aiDailyLimit: dalServer.aiDailyLimit ?? Number(env.VITE_AI_DAILY_LIMIT ?? '3'),
    }
  }
  return {
    supabaseUrl: sviluppo ? env.VITE_SUPABASE_URL : undefined,
    supabaseAnonKey: sviluppo ? env.VITE_SUPABASE_ANON_KEY : undefined,
    vapidPublicKey: dalServer?.vapidPublicKey ?? env.VITE_VAPID_PUBLIC_KEY,
    aiDailyLimit: dalServer?.aiDailyLimit ?? Number(env.VITE_AI_DAILY_LIMIT ?? '3'),
  }
}

export const configurazione = leggiConfigurazione(
  typeof window !== 'undefined' ? window.__CIAK__ : undefined,
  import.meta.env as EnvVite,
  typeof location !== 'undefined' ? location.origin : undefined,
  import.meta.env.DEV,
)
