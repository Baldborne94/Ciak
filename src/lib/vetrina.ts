// La vetrina della videoteca, la parte che si calcola: quali titoli vanno in
// primo piano nel carosello, cosa dice la riga sotto una scheda, e chi è
// «nuovo». Logica pura: i componenti disegnano e basta.

import type { Custodia } from './negozioCustodie'

export type MotivoPrimoPiano = 'Continua a guardare' | 'Appena arrivato' | 'Il commesso consiglia'

export interface PrimoPiano {
  custodia: Custodia
  motivo: MotivoPrimoPiano
}

// I titoli del carosello: per primo ciò che stavi guardando (è il motivo per
// cui si apre la videoteca), poi a turno un arrivo, un consiglio, un altro in
// corso, un altro consiglio. Un titolo una volta sola, anche se sta in più file.
export function primiPiani(file: { inCorso: Custodia[]; novita: Custodia[]; consigliati: Custodia[] }, massimo = 5): PrimoPiano[] {
  const candidati: (PrimoPiano | null)[] = [
    file.inCorso[0] ? { custodia: file.inCorso[0], motivo: 'Continua a guardare' } : null,
    file.novita[0] ? { custodia: file.novita[0], motivo: 'Appena arrivato' } : null,
    file.consigliati[0] ? { custodia: file.consigliati[0], motivo: 'Il commesso consiglia' } : null,
    file.inCorso[1] ? { custodia: file.inCorso[1], motivo: 'Continua a guardare' } : null,
    file.consigliati[1] ? { custodia: file.consigliati[1], motivo: 'Il commesso consiglia' } : null,
  ]
  const visti = new Set<string>()
  const scelti: PrimoPiano[] = []
  for (const c of candidati) {
    if (!c || visti.has(c.custodia.id)) continue
    visti.add(c.custodia.id)
    scelti.push(c)
  }
  return scelti.slice(0, massimo)
}

// Un arrivo resta «nuovo» per due settimane: poi è videoteca come il resto.
const GIORNI_NUOVO = 14

// L'etichetta sulla scheda di un arrivo recente. Di una serie già cominciata
// è arrivato un episodio, non la serie.
export function etichettaNovita(c: Pick<Custodia, 'tipo' | 'aggiunto' | 'inCorso'>, adesso: number): 'Nuovo' | 'Episodio nuovo' | null {
  const quando = c.aggiunto ? Date.parse(c.aggiunto) : NaN
  if (!Number.isFinite(quando) || adesso - quando > GIORNI_NUOVO * 24 * 3600 * 1000 || quando > adesso) return null
  return c.tipo === 'serie' && c.inCorso !== undefined ? 'Episodio nuovo' : 'Nuovo'
}

export function tipoInParole(c: Pick<Custodia, 'tipo' | 'parti'>): string {
  return c.tipo === 'serie' ? 'Serie' : c.tipo === 'cofanetto' && !c.parti ? 'Saga' : 'Film'
}

// «2 h 17 min», «45 min».
export function durataInParole(minuti: number | null | undefined): string | null {
  if (!minuti || minuti <= 0) return null
  const ore = Math.floor(minuti / 60)
  const resto = minuti % 60
  return ore === 0 ? `${resto} min` : resto === 0 ? `${ore} h` : `${ore} h ${resto} min`
}

// La riga sotto il titolo: «★ 8,2 · 1986 · Film», con ciò che si sa.
export function rigaScena(c: Pick<Custodia, 'tipo' | 'parti' | 'anno'>, voto: number | null | undefined, altro: (string | null | undefined)[] = []): string {
  return [voto ? `★ ${voto.toFixed(1).replace('.', ',')}` : null, c.anno?.slice(0, 4), tipoInParole(c), ...altro].filter(Boolean).join(' · ')
}

export interface FilaGenere {
  // L'id del genere su TMDB; null per la fila di chi non ne ha uno suo.
  id: number | null
  nome: string
  // Le prime della fila: tutte, in una fila da quattrocento film, sarebbero
  // quattrocento locandine da disegnare per vederne sei.
  custodie: Custodia[]
  totale: number
}

// La videoteca a file per genere, come la pagina «Film» di una piattaforma:
// una fila per genere, dalla più piena. Un titolo sta in ognuno dei suoi
// generi (un horror di fantascienza si cerca in tutti e due); l'ordine dentro
// la fila è quello dell'elenco (lo ha scelto chi guarda). I generi con meno di
// `minimo` titoli non fanno fila: chi resta fuori da tutte va in «Altro».
export function filePerGenere(
  custodie: Custodia[],
  nomiGeneri: Map<number, string>,
  { minimo = 3, perFila = 24 }: { minimo?: number; perFila?: number } = {},
): FilaGenere[] {
  const perGenere = new Map<number, Custodia[]>()
  for (const c of custodie) {
    for (const g of new Set(c.generi)) {
      if (!nomiGeneri.has(g)) continue
      perGenere.set(g, [...(perGenere.get(g) ?? []), c])
    }
  }
  const file = [...perGenere]
    .filter(([, lista]) => lista.length >= minimo)
    .map(([id, lista]) => ({ id, nome: nomiGeneri.get(id) as string, custodie: lista.slice(0, perFila), totale: lista.length }))
    .sort((a, b) => b.totale - a.totale || a.nome.localeCompare(b.nome, 'it'))
  const inFila = new Set(file.map((f) => f.id))
  const fuori = custodie.filter((c) => !c.generi.some((g) => inFila.has(g)))
  return fuori.length > 0 ? [...file, { id: null, nome: 'Altro', custodie: fuori.slice(0, perFila), totale: fuori.length }] : file
}
