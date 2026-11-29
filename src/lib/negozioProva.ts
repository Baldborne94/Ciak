import type { Custodia, Disco } from './negozioCustodie'

// Una custodia per i test del negozio (logica e componenti): un film col suo
// disco, da cambiare dove serve. Sta qui e non in un test per non ripeterla
// in quattro file, e per non doverla aggiornare in quattro posti quando la
// forma di una custodia cambia.
export function custodia(titolo: string, campi: Partial<Custodia> = {}, disco: Partial<Disco> = {}): Custodia {
  const d: Disco = {
    videoId: `loc-${titolo}`,
    file: `${titolo}.mp4`,
    titoloLettore: titolo,
    titolo,
    anno: campi.anno ?? null,
    episodio: null,
    stato: 'nuovo',
    poster: campi.poster ?? null,
    ...disco,
  }
  return {
    id: titolo,
    titolo,
    anno: null,
    generi: [],
    poster: null,
    tipo: 'film',
    scheda: 'Film',
    chiavi: [],
    registi: [],
    attori: [],
    titoli: [],
    disco: d,
    dischi: [d],
    ...campi,
  }
}
