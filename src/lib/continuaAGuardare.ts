import type { Custodia } from './negozioCustodie'

// «Continua a guardare» si sfoltisce a mano, come sulle piattaforme di
// streaming: un titolo cominciato e lasciato lì (un film iniziato per sbaglio,
// una serie abbandonata) col ✕ esce dalla fila. Si ricorda fin quando lo si
// era guardato: riprenderlo più avanti lo rimette in fila da solo.
//
// Una scelta dell'utente, nell'account (user_continua_tolti, vedi
// toltiAccount.ts e useTolti.ts): tolto dal PC, sparisce anche dal telefono.
// La copia in localStorage serve per averla subito e senza rete, e non è
// ricostruibile: prima del collegamento all'account era l'unica.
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

// Due elenchi di tolti messi insieme (quello del dispositivo e quello
// dell'account): per ogni titolo vale l'ultima volta che lo si è tolto.
export function unisciTolti(a: Tolti, b: Tolti): Tolti {
  const uniti: Tolti = { ...a }
  for (const [k, quando] of Object.entries(b)) if (uniti[k] === undefined || quando > uniti[k]) uniti[k] = quando
  return uniti
}

// Ciò che il dispositivo sa e l'account no (o sa di una volta prima): da
// mandare all'account. Così anche ciò che si era tolto prima che i tolti
// stessero nell'account arriva agli altri dispositivi.
export function daMandare(locali: Tolti, account: Tolti): Tolti {
  return Object.fromEntries(Object.entries(locali).filter(([k, quando]) => account[k] === undefined || quando > account[k]))
}
