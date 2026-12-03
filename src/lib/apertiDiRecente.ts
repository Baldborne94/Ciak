import { logFailure } from './logFailure'
import type { Risultato } from './ricercaUnica'

// Gli ultimi titoli aperti, che Ctrl+K mostra prima di scrivere: quasi
// sempre si cerca ciò che si è appena guardato o stava per guardare.
// Una cronologia del dispositivo, non una copia ricostruibile, ma piccola.

export const CHIAVE_APERTI = 'ciak:aperti-di-recente'
export const QUANTI_APERTI = 6

export interface Aperto {
  tipo: 'movie' | 'tv'
  id: number
  titolo: string
  poster: string | null
  anno: string | null
}

// In testa l'ultimo, senza doppioni (chiave composta: un film e una serie
// possono avere lo stesso id), al più QUANTI_APERTI.
export function conAperto(lista: Aperto[], nuovo: Aperto): Aperto[] {
  const k = (a: Aperto) => `${a.tipo}-${a.id}`
  return [nuovo, ...lista.filter((a) => k(a) !== k(nuovo))].slice(0, QUANTI_APERTI)
}

export function comeRisultati(lista: Aperto[]): Risultato[] {
  return lista.map((a) => ({
    chiave: `${a.tipo}-${a.id}`,
    titolo: a.titolo,
    sotto: [a.tipo === 'movie' ? 'Film' : 'Serie', a.anno].filter(Boolean).join(' · '),
    poster: a.poster,
    azione: 'Apri la scheda',
    href: `/title/${a.tipo}/${a.id}`,
  }))
}

export function leggiAperti(storage: Pick<Storage, 'getItem'> = localStorage): Aperto[] {
  try {
    const v = JSON.parse(storage.getItem(CHIAVE_APERTI) ?? '[]') as unknown
    return Array.isArray(v) ? (v as Aperto[]) : []
  } catch (e) {
    // Una cronologia illeggibile vale come vuota: si ricomincia da qui.
    logFailure('Aperti di recente: lettura')(e)
    return []
  }
}

export function ricordaAperto(nuovo: Aperto, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): void {
  try {
    storage.setItem(CHIAVE_APERTI, JSON.stringify(conAperto(leggiAperti(storage), nuovo)))
  } catch (e) {
    // Memoria piena: la cronologia è una comodità, la scheda si apre lo stesso.
    logFailure('Aperti di recente: salvataggio')(e)
  }
}
