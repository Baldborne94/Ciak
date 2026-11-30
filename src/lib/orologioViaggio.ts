// L'orologio di un viaggio nella cineteca (la camminata verso la sala, il
// salto a un reparto): conta il tempo fotogramma per fotogramma, ma un
// fotogramma lento vale al più PASSO_MASSIMO. Contato dall'orologio vero, un
// fotogramma in ritardo (lo schermo intero, la sala che si accende) faceva
// saltare avanti il cammino: era lo scatto che si vedeva andando in sala.
// Così, invece, il cammino rallenta per un attimo e riprende.

// Due fotogrammi a 60 al secondo.
export const PASSO_MASSIMO = 34

// Ad ogni fotogramma si passa il suo istante (quello di requestAnimationFrame)
// e torna il tempo trascorso del viaggio. Il primo fotogramma è lo zero.
export function orologioViaggio(): (ora: number) => number {
  let trascorso = 0
  let prima: number | null = null
  return (ora) => {
    trascorso += prima === null ? 0 : Math.min(Math.max(ora - prima, 0), PASSO_MASSIMO)
    prima = ora
    return trascorso
  }
}
