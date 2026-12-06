// La copertina di un gioco, da SteamGridDB: un archivio di copertine verticali
// (600×900, come una custodia) scelte e votate dalla comunità. Serve alla
// sezione YouTube, dove un walkthrough aveva per copertina un fotogramma.
//
// La chiave (STEAMGRIDDB_API_KEY) sta solo qui, mai nel browser. Non è un
// proxy aperto: accetta un nome e chiama due indirizzi fissi.

import { eRifacimento, sceltaCopertina, sceltaGioco, variantiNome, type GiocoTrovato, type Griglia } from '../src/lib/giochi'

type Query = Record<string, string | string[] | undefined>

const BASE = 'https://www.steamgriddb.com/api/v2'

// Un nome di gioco: lettere, cifre, spazi e la punteggiatura dei titoli.
export function leggiNome(query: Query): string | null {
  const v = Array.isArray(query.nome) ? query.nome[0] : query.nome
  const nome = v?.trim()
  return nome && nome.length <= 100 && /^[\p{L}\p{N}\s:'’.,&!?+\-–]+$/u.test(nome) ? nome : null
}

type Chiedi = (url: string) => Promise<{ success?: boolean; data?: unknown }>

// Per ogni variante del nome: la ricerca, poi le copertine del gioco trovato,
// verticali di ogni misura (un gioco piccolo come LUTO può non averne a 600×900).
export async function trovaCopertina(nome: string, chiedi: Chiedi): Promise<{ url: string; gioco: string } | null> {
  for (const variante of variantiNome(nome)) {
    const ricerca = await chiedi(`${BASE}/search/autocomplete/${encodeURIComponent(variante)}`)
    // Tolto il «Remake», col nome uguale resta anche l'originale: si prende il più nuovo.
    const piuRecente = eRifacimento(nome) && !eRifacimento(variante)
    const gioco = sceltaGioco((ricerca.data as GiocoTrovato[] | undefined) ?? [], variante, { piuRecente })
    if (!gioco) continue
    const griglie = await chiedi(`${BASE}/grids/game/${gioco.id}?dimensions=600x900,342x482,660x930&types=static&nsfw=false&humor=false&epilepsy=false`)
    const url = sceltaCopertina((griglie.data as Griglia[] | undefined) ?? [])
    if (url) return { url, gioco: gioco.name }
  }
  return null
}

// Una copertina non cambia spesso: un giorno di cache, una settimana di copia vecchia.
const CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800'

interface Req {
  method?: string
  query?: Query
}
interface Res {
  status: (code: number) => Res
  json: (body: unknown) => void
  setHeader: (nome: string, valore: string) => void
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Metodo non consentito. Usa GET.' })
    return
  }
  const chiave = process.env.STEAMGRIDDB_API_KEY?.trim()
  if (!chiave) {
    // Lo si dice una volta sola dal browser (vedi copertineGiochi.ts): è una
    // funzione facoltativa, non un guasto.
    res.status(503).json({ error: 'Copertine dei giochi non configurate (manca STEAMGRIDDB_API_KEY).' })
    return
  }
  const nome = leggiNome(req.query ?? {})
  if (!nome) {
    res.status(400).json({ error: 'Serve il nome di un gioco.' })
    return
  }
  try {
    const trovata = await trovaCopertina(nome, async (url) => {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${chiave}`, Accept: 'application/json' } })
      // Un gioco senza copertine è una risposta, non un errore.
      if (r.status === 404) return { success: true, data: [] }
      if (!r.ok) throw new Error(`SteamGridDB ha risposto ${r.status}`)
      return (await r.json()) as { success?: boolean; data?: unknown }
    })
    res.setHeader('Cache-Control', CACHE)
    res.status(200).json(trovata ?? { url: null })
  } catch (e) {
    res.status(502).json({ error: (e as Error).message })
  }
}
