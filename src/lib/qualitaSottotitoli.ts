// Quale sottotitolo mostrare fra più tracce nella stessa lingua. I file non
// sempre le nominano (Chernobyl: tre tracce «eng» senza titolo dentro l'MP4,
// e Ciak prendeva la prima, quella dei soli cartelli in russo). Il contenuto
// però le distingue da sé: quella completa ha battute per tutto il film,
// quella dei cartelli poche decine, quella per non udenti anche i rumori fra
// parentesi. Logica pura, coi suoi test.

export interface QualitaVtt {
  battute: number
  // La parte delle battute che sono solo rumori o musica («[porta che sbatte]», «♪»).
  rumori: number
}

const RUMORE = /^[-–\s]*[[(♪]/

export function qualitaVtt(vtt: string): QualitaVtt {
  let battute = 0
  let rumorose = 0
  for (const blocco of vtt.split(/\r?\n\s*\r?\n/)) {
    const righe = blocco.split(/\r?\n/)
    const tempo = righe.findIndex((r) => r.includes('-->'))
    if (tempo < 0) continue
    const testo = righe
      .slice(tempo + 1)
      .map((r) => r.replace(/<[^>]*>/g, '').trim())
      .filter(Boolean)
    if (testo.length === 0) continue
    battute++
    if (testo.every((r) => RUMORE.test(r))) rumorose++
  }
  return { battute, rumori: battute > 0 ? rumorose / battute : 0 }
}

export interface TracciaDaOrdinare extends QualitaVtt {
  lingua: string | null
  titolo: string
  // Il segno «forzato» del file, quando c'è.
  forzato: boolean
}

const codice = (l: string | null) => (l === 'ita' || l === 'it' ? 'it' : l === 'eng' || l === 'en' ? 'en' : l)
const ordineLingua = (l: string | null) => ({ it: 0, en: 1 })[codice(l) as 'it' | 'en'] ?? 2

// Una traccia con meno di un terzo delle battute della più ricca nella sua
// lingua non è il film intero: sono i cartelli, o i dialoghi in un'altra lingua.
const QUOTA_CARTELLI = 0.3
// Una battuta su venti fatta solo di rumori: è per non udenti.
const QUOTA_RUMORI = 0.05

function soloCartelli(x: TracciaDaOrdinare, tutte: TracciaDaOrdinare[]): boolean {
  if (x.forzato || x.battute === 0) return true
  const piuRicca = Math.max(...tutte.filter((y) => codice(y.lingua) === codice(x.lingua)).map((y) => y.battute))
  return x.battute < piuRicca * QUOTA_CARTELLI
}

function perNonUdenti(x: TracciaDaOrdinare): boolean {
  return /\bsdh\b|hearing|non udenti|\bcc\b/i.test(x.titolo) || x.rumori >= QUOTA_RUMORI
}

// Le lingue nel loro ordine (italiano, inglese, il resto); dentro ognuna
// prima la traccia completa, poi quella per non udenti, ultimi i cartelli.
// Il lettore mostra la prima della lingua scelta.
export function ordinaPerQualita<T extends TracciaDaOrdinare>(tracce: T[]): T[] {
  return [...tracce].sort(
    (a, b) =>
      ordineLingua(a.lingua) - ordineLingua(b.lingua) ||
      Number(soloCartelli(a, tracce)) - Number(soloCartelli(b, tracce)) ||
      Number(perNonUdenti(a)) - Number(perNonUdenti(b)) ||
      b.battute - a.battute,
  )
}

// Cosa scrivere accanto alla lingua nel menu CC, quando non è la traccia intera.
export function descriviTraccia(x: TracciaDaOrdinare, tutte: TracciaDaOrdinare[]): string | null {
  if (soloCartelli(x, tutte)) return 'solo cartelli'
  if (perNonUdenti(x)) return 'per non udenti'
  return null
}
