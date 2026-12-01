// Lo sguardo col mouse nella Cineteca (vedi useCamminata): quanto gira per
// ogni pixel di mouse, e quali movimenti non credere.
//
// Dal PC del salotto (schermo 4K, Chrome su Windows): col puntatore catturato
// la vista faceva scatti enormi, di lato, a terra, dietro, mentre sul PC di
// sempre andava liscia. Su Windows Chrome cattura il puntatore riportandolo
// al centro a ogni passo e calcola il movimento dalla posizione: con certi
// schermi e certi mouse qualche evento arriva con centinaia di pixel che il
// mouse non ha fatto. Due rimedi: dove si può si chiedono i movimenti grezzi
// del mouse (`unadjustedMovement`, che non passano dal cursore), e uno
// scatto che nessuna mano fa si scarta.

// Radianti per pixel di mouse: un palmo di tappetino fa mezzo giro.
export const SENSIBILITA_BASE = 0.0022

// Una scelta del dispositivo (ogni mouse è diverso), non una copia ricostruibile.
export const CHIAVE_SENSIBILITA = 'ciak:sensibilita-mouse'
export const SENSIBILITA_MIN = 0.25
export const SENSIBILITA_MAX = 3

export function leggiSensibilita(): number {
  try {
    const v = Number(JSON.parse(localStorage.getItem(CHIAVE_SENSIBILITA) ?? '1'))
    return Number.isFinite(v) ? Math.min(SENSIBILITA_MAX, Math.max(SENSIBILITA_MIN, v)) : 1
  } catch {
    return 1
  }
}

// Oltre questo, in un evento solo, non è una mano: anche un gesto rapido col
// mouse a 125 eventi al secondo ne fa qualche decina.
const SCATTO_IMPOSSIBILE = 250
// Uno scatto molto più grande di quelli appena prima, partendo da fermi o
// quasi, è lo stesso guasto in piccolo: i movimenti veri crescono per gradi.
// Sotto questa misura si crede a tutto, anche da fermi.
const SCATTO_SOSPETTO = 150
const VOLTE_LA_MEDIA = 8

// Si crede a questo movimento? `recenti` sono le ampiezze degli ultimi
// movimenti accettati (al più gli ultimi quattro).
export function movimentoCredibile(recenti: number[], dx: number, dy: number): boolean {
  const m = Math.hypot(dx, dy)
  if (m > SCATTO_IMPOSSIBILE) return false
  if (m <= SCATTO_SOSPETTO) return true
  const media = recenti.length ? recenti.reduce((a, b) => a + b, 0) / recenti.length : 0
  return m <= VOLTE_LA_MEDIA * (media + 4)
}

// Ricorda l'ampiezza di un movimento accettato.
export function ricorda(recenti: number[], dx: number, dy: number): number[] {
  return [...recenti.slice(-3), Math.hypot(dx, dy)]
}
