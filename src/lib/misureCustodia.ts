// La custodia di un Blu-ray: 135 × 171 mm. Grande quanto lo schermo lascia:
// è lei l'interfaccia, non una finestra che la contiene. Aperta sono due facce
// affiancate; sul telefono in verticale si apre verso l'alto (i dischi sopra,
// il libretto sotto), o le due facce sarebbero due francobolli.
export const PROPORZIONE = 171 / 135
const LARGHEZZA_MASSIMA = 560
// Lo spazio sotto la custodia: il suggerimento e i due pulsanti.
const SOTTO = 130
export function misureCustodia(larghezza: number, altezza: number): { L: number; verticale: boolean } {
  const verticale = larghezza < 640 && altezza > larghezza
  const L = verticale
    ? Math.min(larghezza - 24, (altezza - SOTTO) / 2 / PROPORZIONE)
    : Math.min((larghezza - 32) / 2, (altezza - SOTTO) / PROPORZIONE, LARGHEZZA_MASSIMA)
  return { L: Math.max(140, Math.floor(L)), verticale }
}
