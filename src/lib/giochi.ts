// Le copertine dei giochi per la sezione YouTube: un walkthrough di Silent
// Hill f sullo scaffale aveva per copertina un fotogramma scuro del video.
// Qui la logica pura: quale gioco è dal titolo del video, e quale risultato
// di SteamGridDB (un archivio di copertine verticali, 600×900) è quel gioco.
// La richiesta vera sta in api/copertina-gioco.ts, con la chiave sul server.

// Un video è di un gioco solo se il titolo lo dice: un vlog o una canzone
// finirebbero abbinati a un gioco col nome simile.
const DI_GIOCO = /\b(?:gameplay|walkthrough|longplay|playthrough|full\s+game|let'?s\s+play|all\s+cutscenes|game\s+movie|no\s+commentary|guida\s+completa|soluzione\s+completa)\b/i

// Dove finisce il nome del gioco: la prima di queste parole, o un separatore
// («|», «[», «(», « - »). I due punti no: stanno nei nomi veri («Star Wars:
// Outlaws»); se restano in fondo («Outlast 2: Full Game») si tolgono.
const FINE_NOME =
  /\s*(?:\||\[|\(|\s[-–—]\s|\b(?:gameplay|walkthrough|longplay|playthrough|full\s+game|let'?s\s+play|all\s+cutscenes|game\s+movie|no\s+commentary|guida\s+completa|soluzione|part|parte|episode|episodio|ep\.?\s*\d|ending|finale|\d{1,3}%|4k|8k|1080p|1440p|2160p|60\s*fps|ps[345]\b|pc\b|xbox|switch|ultra\b|hdr\b))/i

export function giocoDaTitolo(titolo: string): string | null {
  if (!DI_GIOCO.test(titolo)) return null
  const fine = titolo.search(FINE_NOME)
  const nome = (fine >= 0 ? titolo.slice(0, fine) : titolo).replace(/[\s:;,.\-–—|]+$/, '').trim()
  return nome.length >= 2 ? nome : null
}

const ROMANI: [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
]
function romano(n: number): string {
  let resto = n
  let s = ''
  for (const [valore, cifre] of ROMANI) {
    while (resto >= valore) {
      s += cifre
      resto -= valore
    }
  }
  return s
}

// I nomi da provare, in ordine: com'è, senza «Remake» o «Remastered» (Silent
// Hill 2 del 2024 si chiama così e basta), col numero in cifre romane (il
// video dice «Final Fantasy 16», il gioco è «Final Fantasy XVI»).
export function variantiNome(nome: string): string[] {
  const varianti = [nome]
  const senzaEdizione = nome.replace(/\s+(?:remake|remastered|remaster|definitive\s+edition|director'?s\s+cut|hd)\s*$/i, '').trim()
  if (senzaEdizione && senzaEdizione !== nome) varianti.push(senzaEdizione)
  for (const v of [...varianti]) {
    const numero = /^(.*\S)\s+(\d{1,2})$/.exec(v)
    if (numero && Number(numero[2]) >= 2 && Number(numero[2]) <= 30) varianti.push(`${numero[1]} ${romano(Number(numero[2]))}`)
  }
  return [...new Set(varianti)]
}

const normale = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '')

export interface GiocoTrovato {
  id: number
  name: string
}

// Quale risultato della ricerca è il gioco: quello col nome uguale; se no il
// più lungo contenuto nel nome cercato («Silent Hill 2» per «Silent Hill 2
// Remake», non «Silent Hill»); se no il più corto che lo contiene («Death
// Stranding 2: On the Beach» per «Death Stranding 2»). Niente di tutto questo,
// meglio nessuna copertina che quella di un altro gioco.
export function sceltaGioco(risultati: GiocoTrovato[], cercato: string): GiocoTrovato | null {
  const c = normale(cercato)
  if (!c) return null
  const conNome = risultati.map((r) => ({ r, n: normale(r.name) })).filter((x) => x.n)
  const uguale = conNome.find((x) => x.n === c)
  if (uguale) return uguale.r
  const dentro = conNome.filter((x) => c.includes(x.n) && x.n.length >= 4).sort((a, b) => b.n.length - a.n.length)[0]
  if (dentro) return dentro.r
  const contiene = conNome.filter((x) => x.n.includes(c)).sort((a, b) => a.n.length - b.n.length)[0]
  return contiene?.r ?? null
}

export interface Griglia {
  url: string
  width?: number
  height?: number
  score?: number
  nsfw?: boolean
  humor?: boolean
  epilepsy?: boolean
}

// La copertina fra quelle del gioco: verticale, ferma, senza scherzi, la più
// votata dalla comunità.
export function sceltaCopertina(griglie: Griglia[]): string | null {
  const buone = griglie.filter((g) => g.url && !g.nsfw && !g.humor && !g.epilepsy && (!g.width || !g.height || g.height > g.width))
  return buone.sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]?.url ?? null
}
