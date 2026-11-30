// «Nelle puntate precedenti»: il riassunto della storia fin qui di una serie,
// dalle trame di TMDB degli episodi già visti (le manda il browser, vedi
// src/lib/puntatePrecedenti.ts). Solo lato server (ANTHROPIC_API_KEY).
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'

// La guardia AI è INLINE in ogni endpoint (non importata da un modulo condiviso
// ./_lib): così il codice finisce SEMPRE nel bundle della singola funzione
// serverless di Vercel. Un modulo condiviso non veniva incluso nel deploy →
// "Cannot find module aiGuard" (import dinamico) o 500 generico (import statico).
const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? ''
const ANON_KEY = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? ''
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
const AI_DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? '3')

interface GuardReq {
  headers?: Record<string, string | string[] | undefined>
}
interface GuardRes {
  status: (code: number) => GuardRes
  json: (body: unknown) => void
}

// Auth (JWT Supabase) + tetto giornaliero per utente (tabella ai_usage, RPC
// consume_ai_credit). Ritorna { creditsLeft } se ok, oppure null dopo aver già
// risposto con 401/429/503/500 (il chiamante deve solo fare return).
async function guardAi(req: GuardReq, res: GuardRes): Promise<{ creditsLeft: number | null } | null> {
  try {
    if (!SUPABASE_URL || !ANON_KEY) {
      res.status(503).json({ error: 'Autenticazione non configurata lato server.' })
      return null
    }
    const raw = req.headers?.authorization ?? req.headers?.Authorization
    const value = Array.isArray(raw) ? raw[0] : raw
    const token = value ? /^Bearer\s+(.+)$/i.exec(value)?.[1] ?? null : null
    if (!token) {
      res.status(401).json({ error: 'Accedi per usare le funzioni AI.' })
      return null
    }
    const supa = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } })
    const { data, error } = await supa.auth.getUser(token)
    if (error || !data?.user) {
      res.status(401).json({ error: 'Sessione non valida. Accedi di nuovo.' })
      return null
    }
    if (!SERVICE_ROLE_KEY) return { creditsLeft: null } // auth-only: tetto non configurato
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const { data: count, error: rpcErr } = await admin.rpc('consume_ai_credit', {
      p_user_id: data.user.id,
      p_limit: AI_DAILY_LIMIT,
    })
    if (rpcErr) return { creditsLeft: null } // DB ko → non bloccare un utente legittimo
    const used = Number(count)
    if (used === -1) {
      res.status(429).json({
        error: `Hai raggiunto il limite di ${AI_DAILY_LIMIT} usi AI per oggi. Riprova domani.`,
        aiCreditsLeft: 0,
      })
      return null
    }
    return { creditsLeft: Math.max(0, AI_DAILY_LIMIT - used) }
  } catch (err) {
    res.status(500).json({ error: `Errore nel controllo accessi AI: ${(err as Error).message}` })
    return null
  }
}

export interface EpisodioTrama {
  stagione: number
  episodio: number
  titolo: string
  trama: string
}

export interface RichiestaRiassunto {
  serie?: string
  stagione?: number
  episodio?: number
  episodi?: EpisodioTrama[]
}

// Al più quanto serve: chi chiama è il browser, e una richiesta enorme
// costerebbe crediti veri.
export const MAX_EPISODI = 40
export const MAX_TRAMA = 1200

// Ripulisce ciò che arriva dal browser: numeri veri, testi tagliati, solo gli
// episodi prima di quello da vedere (gli altri sarebbero anticipazioni).
export function pulisciRichiesta(r: RichiestaRiassunto): { serie: string; stagione: number; episodio: number; episodi: EpisodioTrama[] } | null {
  const serie = typeof r.serie === 'string' ? r.serie.trim().slice(0, 200) : ''
  const stagione = Number(r.stagione)
  const episodio = Number(r.episodio)
  if (!serie || !Number.isInteger(stagione) || !Number.isInteger(episodio) || stagione < 1 || episodio < 1) return null
  const episodi = (Array.isArray(r.episodi) ? r.episodi : [])
    .filter((e) => e && Number.isInteger(e.stagione) && Number.isInteger(e.episodio) && typeof e.trama === 'string' && e.trama.trim())
    .filter((e) => e.stagione < stagione || (e.stagione === stagione && e.episodio < episodio))
    .slice(-MAX_EPISODI)
    .map((e) => ({ stagione: e.stagione, episodio: e.episodio, titolo: String(e.titolo ?? '').slice(0, 200), trama: e.trama.trim().slice(0, MAX_TRAMA) }))
  return episodi.length > 0 ? { serie, stagione, episodio, episodi } : null
}

export const ISTRUZIONI = `Scrivi il «Nelle puntate precedenti» di una serie TV per chi la riprende dopo una pausa, in italiano.
Usa SOLO le trame degli episodi che ricevi: sono quelli già visti. Non dire, non ipotizzare e non lasciar intendere niente di ciò che succede dopo: chi legge non l'ha ancora visto.
Racconta la storia fin qui in prosa scorrevole, al presente, in 120-220 parole: prima l'arco generale in breve, poi più nel dettaglio gli ultimi episodi, perché sono quelli che servono per capire il prossimo. Ricorda chi sono i personaggi principali quando li nomini.
Niente titoli, elenchi, numeri di episodio o commenti sulla serie: solo il riassunto.`

export function promptRiassunto(r: { serie: string; stagione: number; episodio: number; episodi: EpisodioTrama[] }): string {
  const trame = r.episodi.map((e) => `S${e.stagione}E${e.episodio}${e.titolo ? ` «${e.titolo}»` : ''}: ${e.trama}`).join('\n')
  return `Serie: ${r.serie}\nSto per vedere la stagione ${r.stagione}, episodio ${r.episodio}.\n\nGli episodi già visti:\n${trame}`
}

export const config = { maxDuration: 60 }

interface ApiRequest {
  method?: string
  headers?: Record<string, string | string[] | undefined>
  body?: RichiestaRiassunto | string
}
interface ApiResponse {
  status: (code: number) => ApiResponse
  json: (body: unknown) => void
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metodo non consentito. Usa POST.' })
    return
  }
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    res.status(503).json({ error: 'AI non configurata (manca ANTHROPIC_API_KEY lato server).' })
    return
  }
  let corpo: RichiestaRiassunto
  try {
    corpo = typeof req.body === 'string' ? (JSON.parse(req.body || '{}') as RichiestaRiassunto) : (req.body ?? {})
  } catch {
    res.status(400).json({ error: 'Richiesta non valida.' })
    return
  }
  const richiesta = pulisciRichiesta(corpo)
  if (!richiesta) {
    res.status(400).json({ error: 'Servono il nome della serie e le trame degli episodi già visti.' })
    return
  }

  try {
    const guard = await guardAi(req, res)
    if (!guard) return

    const client = new Anthropic({ apiKey })
    // Un riassunto breve da testi già scritti: impegno basso basta. Se il
    // modello rifiuta (i filtri di sicurezza possono scambiare una trama
    // violenta per altro), la stessa richiesta passa al modello di riserva.
    const message = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-06-01'],
      fallbacks: [{ model: 'claude-opus-4-8' }],
      output_config: { effort: 'low' },
      system: ISTRUZIONI,
      messages: [{ role: 'user', content: promptRiassunto(richiesta) }],
    })
    if (message.stop_reason === 'refusal') {
      res.status(502).json({ error: 'Claude non ha voluto riassumere questa serie. Riprova più tardi.' })
      return
    }
    const testo = message.content
      .flatMap((b) => (b.type === 'text' ? [b.text] : []))
      .join('\n')
      .trim()
    if (!testo) {
      res.status(502).json({ error: 'Il riassunto è arrivato vuoto. Riprova.' })
      return
    }
    res.status(200).json({ riassunto: testo, aiCreditsLeft: guard.creditsLeft })
  } catch (err) {
    if (err instanceof Anthropic.APIError && /credit balance is too low/i.test(err.message)) {
      res.status(502).json({ error: 'Crediti AI esauriti: ricarica il saldo su Anthropic (Plans & Billing).' })
      return
    }
    res.status(500).json({ error: `Errore nel riassunto: ${(err as Error).message}` })
  }
}
