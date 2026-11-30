import { leggiVtt } from './vtt'

// Cercare nei dialoghi: «quel film dove dicono "…"», e il film si apre a quel
// minuto. I sottotitoli che Ciak ha visto (vedi indiceDialoghi.ts) sono un
// indice di tutto ciò che si dice nella videoteca, battuta per battuta.

export interface BattutaIndice {
  t: number // secondi dall'inizio
  testo: string
}

export interface VoceDialoghi {
  id: string // il fileId del lettore
  titolo: string
  lingua: string | null
  battute: BattutaIndice[]
}

export interface Trovata {
  id: string
  titolo: string
  t: number
  testo: string
}

// Le battute di un WebVTT, su una riga: le scritte a schermo in alto
// (cartelli, insegne) non sono dialoghi, ma si cercano lo stesso — «quel
// film col cartello…» — quindi restano.
export function battuteDaVtt(vtt: string): BattutaIndice[] {
  const battute: BattutaIndice[] = []
  for (const b of leggiVtt(vtt)) {
    const testo = b.testo.replace(/\s*\n\s*/g, ' ').trim()
    // Lo stesso testo ripetuto di seguito (un sottotitolo spezzato in due
    // tempi) è una battuta sola.
    if (!testo || battute[battute.length - 1]?.testo === testo) continue
    battute.push({ t: Math.floor(b.inizio), testo })
  }
  return battute
}

// Fra più tracce, quella da tenere: l'italiano, poi l'inglese, poi la prima.
export function tracciaDaIndicizzare<T extends { lingua: string | null; tipo?: string | null }>(tracce: T[]): T | null {
  // «Solo cartelli» ha poche righe: si cerca la traccia intera.
  const intere = tracce.filter((t) => !t.tipo || !/cartelli|forzat/i.test(t.tipo))
  const scelta = (l: string[]) => intere.find((t) => t.lingua !== null && l.includes(t.lingua.toLowerCase()))
  return scelta(['it', 'ita']) ?? scelta(['en', 'eng']) ?? intere[0] ?? null
}

// Senza accenti, maiuscole e punteggiatura: «Perché?» si trova con «perche».
export function normalizza(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`´]/g, "'")
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .trim()
}

export const PER_TITOLO = 5
export const MASSIMO = 60

// Le battute che contengono la frase. Una battuta spesso è spezzata in due
// sottotitoli di seguito («Non sono io / il cattivo»): si cerca anche a
// cavallo di due, e vale l'ora della prima.
export function cercaDialoghi(voci: VoceDialoghi[], domanda: string): Trovata[] {
  const cercata = normalizza(domanda)
  if (cercata.length < 3) return []
  const trovate: Trovata[] = []
  for (const v of voci) {
    let qui = 0
    for (let i = 0; i < v.battute.length && qui < PER_TITOLO; i++) {
      const b = v.battute[i]
      const dopo = v.battute[i + 1]
      const sola = normalizza(b.testo).includes(cercata)
      // A cavallo: solo se la frase non sta già tutta nella seconda, che
      // altrimenti si troverebbe due volte.
      const insieme = !sola && dopo && normalizza(`${b.testo} ${dopo.testo}`).includes(cercata) && !normalizza(dopo.testo).includes(cercata)
      if (!sola && !insieme) continue
      trovate.push({ id: v.id, titolo: v.titolo, t: b.t, testo: insieme ? `${b.testo} ${dopo.testo}` : b.testo })
      qui++
      if (insieme) i++
    }
    if (trovate.length >= MASSIMO) break
  }
  return trovate.slice(0, MASSIMO)
}

// I risultati per titolo, nell'ordine in cui arrivano.
export function perTitolo(trovate: Trovata[]): { id: string; titolo: string; battute: Trovata[] }[] {
  const gruppi = new Map<string, { id: string; titolo: string; battute: Trovata[] }>()
  for (const t of trovate) {
    const g = gruppi.get(t.id) ?? { id: t.id, titolo: t.titolo, battute: [] }
    g.battute.push(t)
    gruppi.set(t.id, g)
  }
  return [...gruppi.values()]
}
