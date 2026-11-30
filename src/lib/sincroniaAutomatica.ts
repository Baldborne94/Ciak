import { PASSO_SINCRONIA } from './sceltaSottotitoli'

// Sottotitoli che si mettono in sincrono da soli: mentre il film va, Ciak
// ascolta l'audio e annota quando c'è una voce (l'energia nella banda del
// parlato); poi prova a spostare le battute avanti e indietro e tiene lo
// spostamento per cui «si parla» e «c'è una battuta» coincidono di più. Lo
// stesso che fanno a mano G e H, ma guardando un minuto e mezzo di film
// invece di una frase.

export interface Campione {
  t: number // secondi del film
  energia: number // potenza nella banda della voce, lineare
}

export interface Intervallo {
  inizio: number
  fine: number
}

// La banda della voce: sotto c'è la musica di fondo, sopra i fruscii.
export const VOCE_DA_HZ = 300
export const VOCE_A_HZ = 3400
// Quanti campioni servono prima di decidere: con un campione ogni 50 ms, un
// minuto e mezzo di film.
export const CAMPIONI_PER_DECIDERE = 1800
export const CERCA_FINO_A = 15 // secondi, avanti e indietro
// Quanto il migliore deve staccarsi dagli altri spostamenti per fidarsi.
export const STACCO_MINIMO = 3

// La potenza (lineare) nella banda della voce, dai decibel di un analizzatore.
export function energiaVoce(decibel: Float32Array | number[], frequenzaCampionamento: number, dimensioneFft: number): number {
  const hzPerBanda = frequenzaCampionamento / dimensioneFft
  const da = Math.max(0, Math.floor(VOCE_DA_HZ / hzPerBanda))
  const a = Math.min(decibel.length - 1, Math.ceil(VOCE_A_HZ / hzPerBanda))
  let somma = 0
  for (let i = da; i <= a; i++) if (Number.isFinite(decibel[i])) somma += 10 ** (decibel[i] / 10)
  return somma
}

// Si parla dove l'energia supera la mediana: nei film la voce occupa circa
// metà del tempo, e una soglia relativa regge volumi diversi.
export function voceDa(campioni: Campione[]): { t: number; parla: boolean }[] {
  if (campioni.length === 0) return []
  const ordinate = campioni.map((c) => c.energia).sort((a, b) => a - b)
  const n = ordinate.length
  const soglia = n % 2 ? ordinate[(n - 1) / 2] : (ordinate[n / 2 - 1] + ordinate[n / 2]) / 2
  return campioni.map((c) => ({ t: c.t, parla: c.energia > soglia }))
}

function attivaAl(battute: Intervallo[], t: number): boolean {
  // Ricerca binaria sull'inizio: le battute sono in ordine.
  let basso = 0
  let alto = battute.length - 1
  let trovata = -1
  while (basso <= alto) {
    const m = (basso + alto) >> 1
    if (battute[m].inizio <= t) {
      trovata = m
      basso = m + 1
    } else alto = m - 1
  }
  // Anche quella prima: due battute possono sovrapporsi.
  for (let i = trovata; i >= Math.max(0, trovata - 1); i--) if (battute[i].inizio <= t && t < battute[i].fine) return true
  return false
}

export interface Esito {
  spostamento: number // secondi, come lo spostamento di G e H: in più, le battute arrivano dopo
  sicuro: boolean
}

// Lo spostamento per cui voce e battute vanno più d'accordo: la correlazione
// fra «si parla» e «c'è una battuta», per ogni spostamento a passi di un
// quarto di secondo. Sicuro solo se il migliore si stacca nettamente dagli
// altri (in deviazioni standard): un film muto per metà del campione, o un
// sottotitolo di un altro montaggio, non deve spostare niente a caso.
export function migliorSpostamento(voce: { t: number; parla: boolean }[], battute: Intervallo[]): Esito {
  const ordinate = [...battute].sort((a, b) => a.inizio - b.inizio)
  if (voce.length < 100 || ordinate.length < 5) return { spostamento: 0, sicuro: false }
  const p: number[] = voce.map((v) => (v.parla ? 1 : 0))
  const mediaP = p.reduce((s, x) => s + x, 0) / p.length
  const punteggi: { spostamento: number; punteggio: number }[] = []
  for (let passi = -CERCA_FINO_A / PASSO_SINCRONIA; passi <= CERCA_FINO_A / PASSO_SINCRONIA; passi++) {
    const spostamento = passi * PASSO_SINCRONIA
    const a: number[] = voce.map((v) => (attivaAl(ordinate, v.t - spostamento) ? 1 : 0))
    const mediaA = a.reduce((s, x) => s + x, 0) / a.length
    let somma = 0
    for (let i = 0; i < p.length; i++) somma += (p[i] - mediaP) * (a[i] - mediaA)
    punteggi.push({ spostamento, punteggio: somma / p.length })
  }
  const migliore = punteggi.reduce((m, x) => (x.punteggio > m.punteggio ? x : m))
  const media = punteggi.reduce((s, x) => s + x.punteggio, 0) / punteggi.length
  const scarto = Math.sqrt(punteggi.reduce((s, x) => s + (x.punteggio - media) ** 2, 0) / punteggi.length)
  const sicuro = migliore.punteggio > 0 && scarto > 0 && (migliore.punteggio - media) / scarto >= STACCO_MINIMO
  return { spostamento: Math.round(migliore.spostamento * 100) / 100, sicuro }
}
