// Quando aprire la porta della Cineteca. Prima la sala si mostrava al primo
// dato arrivato e si rifaceva a ogni dato dopo: l'elenco, poi i generi (le
// custodie cambiavano scaffale sotto gli occhi), le saghe, l'arredo coi tuoi
// gusti, le locandine una alla volta. Ora si aspetta che il negozio sia
// allestito, dietro un ingresso che dice a che punto è, e la sala si accende
// una volta sola. Mai per sempre, però: dopo ATTESA_MASSIMA si entra comunque,
// e ciò che manca arriva dopo.

export const ATTESA_MASSIMA = 8000

export interface StatoAllestimento {
  // L'elenco dei video: letto ora, o la copia dell'ultima lettura.
  elenco: boolean
  // Generi, anni e saghe dal catalogo: decidono in che scaffale sta ogni custodia.
  catalogo: boolean
  // Saghe fatte a mano, archivio (preferiti e voti, per l'arredo) e sottogeneri.
  arredo: boolean
  // Le locandine all'ingresso, già scaricate.
  locandine: boolean
  // Passata l'attesa massima.
  scaduto: boolean
}

export interface Passo {
  nome: string
  fatto: boolean
}

export function passiAllestimento(s: StatoAllestimento): Passo[] {
  return [
    { nome: 'Accendo le luci', fatto: s.elenco },
    { nome: 'Metto i film sugli scaffali', fatto: s.elenco && s.catalogo },
    { nome: 'Sistemo gli espositori', fatto: s.arredo },
    { nome: 'Appendo le locandine', fatto: s.locandine },
  ]
}

export function cinetecaPronta(s: StatoAllestimento): boolean {
  return s.scaduto || passiAllestimento(s).every((p) => p.fatto)
}
