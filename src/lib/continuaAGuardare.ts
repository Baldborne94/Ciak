import type { Custodia } from './negozioCustodie'

// «Continua a guardare» si sfoltisce a mano, come sulle piattaforme di
// streaming: un titolo cominciato e lasciato lì (un film iniziato per sbaglio,
// una serie abbandonata) col ✕ esce dalla fila. Si ricorda fin quando lo si
// era guardato: riprenderlo più avanti lo rimette in fila da solo.
//
// Una scelta del dispositivo, in localStorage: non una copia ricostruibile.
export const CHIAVE_TOLTI = 'ciak:continua-tolti'

// Custodia → l'ultima volta che la si guardava quando è stata tolta (ISO, vuoto se non si sapeva).
export type Tolti = Record<string, string>

export function togli(tolti: Tolti, c: Pick<Custodia, 'id' | 'inCorso'>): Tolti {
  return { ...tolti, [c.id]: c.inCorso ?? '' }
}

function tolta(tolti: Tolti, c: Pick<Custodia, 'id' | 'inCorso'>): boolean {
  const quando = tolti[c.id]
  return quando !== undefined && c.inCorso !== undefined && c.inCorso <= quando
}

// Le custodie, con quelle tolte non più «in corso»: così spariscono da ogni
// fila e da ogni espositore che si fa con `inCorso` (la vetrina della
// videoteca e la Cineteca), senza toccare ciò che si è visto.
export function senzaTolti<C extends Pick<Custodia, 'id' | 'inCorso'>>(custodie: C[], tolti: Tolti): C[] {
  return custodie.map((c) => {
    if (!tolta(tolti, c)) return c
    const resto = { ...c }
    delete resto.inCorso
    return resto
  })
}
