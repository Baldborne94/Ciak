// Quanto grandi i dischi nella vaschetta e in quante colonne, perché ci
// stiano tutti: con sette stagioni in due colonne la fila di sopra finiva
// tagliata sotto il bordo, e per vederla bisognava scorrere. Si prova da una
// a quattro colonne e si tiene quella coi dischi più grandi. Solo quando
// sono davvero tanti (i quindici film di un cofanetto Pixar) i dischi hanno
// una misura minima e la vaschetta scorre.

export interface Disposizione {
  misura: number
  colonne: number
  // Le proporzioni della vaschetta, uguali per il disegno e per il conto.
  carattere: number
  spazio: { colonne: number; righe: number; sotto: number }
}

// L'incavo è un po' più largo del disco.
export const INCAVO = 1.06

export function disposizioneDischi(L: number, A: number, quanti: number): Disposizione {
  const carattere = Math.max(9, Math.round(L * 0.026))
  const spazio = { colonne: Math.round(L * 0.04), righe: Math.round(L * 0.03), sotto: Math.round(L * 0.012) }
  if (quanti <= 1) return { misura: Math.round(L * 0.74), colonne: 1, carattere, spazio }
  // Lo spazio dentro la vaschetta: il bordo di plastica (3% per lato, della
  // larghezza anche in altezza, come il padding in percentuale) e il margine
  // interno (4% della larghezza interna).
  const interna = L * 0.94
  const larga = interna * 0.92
  const alta = A - L * 0.06 - interna * 0.08
  // Sotto ogni disco il nome, al più su due righe.
  const nome = spazio.sotto + carattere * 2.4
  let migliore = { misura: 0, colonne: 2 }
  for (let colonne = 1; colonne <= 4; colonne++) {
    const righe = Math.ceil(quanti / colonne)
    const perLargo = (larga - (colonne - 1) * spazio.colonne) / colonne / INCAVO
    const perAlto = ((alta - (righe - 1) * spazio.righe) / righe - nome) / INCAVO
    const misura = Math.floor(Math.min(perLargo, perAlto, L * 0.45))
    if (misura > migliore.misura) migliore = { misura, colonne }
  }
  return { ...migliore, misura: Math.max(migliore.misura, Math.round(L * 0.17)), carattere, spazio }
}
