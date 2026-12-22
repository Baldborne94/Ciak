import type { VoceStreaming } from './streaming'

// Ciak ricorda in user_streaming il titolo di ogni file che ha visto passare,
// e la riga resta anche quando il file se ne va: spostato, rinominato (Jellyfin
// gli dà un id nuovo), cancellato, o rimasto dai tempi di Google Drive. A
// dicembre erano 12.207 righe per 6.750 file: metà dei 6 MB che la videoteca
// scaricava a ogni apertura era di file che non c'erano più.

// Com'è andata l'ultima lettura della videoteca: quali id ha trovato, e di
// quali fonti si può dire «se non c'è, non c'è». Una fonte che non ha risposto,
// o la cartella letta solo in parte (le categorie del server di casa si
// saltano, vedi categorieCoperte), non dice niente dei suoi file.
export interface LetturaVideoteca {
  presenti: ReadonlySet<string>
  // Il server di casa ha risposto, con tutto l'elenco.
  casaIntera: boolean
  // La cartella è stata letta tutta, senza saltare niente.
  cartellaIntera: boolean
}

// Una riga che dice qualcosa che altrove non c'è resta, anche se il file non
// c'è: un «visto» (Il tuo anno in videoteca), un punto di ripresa (il file può
// tornare), un titolo scelto a mano (un file della cartella ritrovato col
// nome e il peso di prima lo ritrova).
function preziosa(v: VoceStreaming): boolean {
  return !!v.visto_il || v.posizione > 0 || (v.secondi_visti ?? 0) > 0 || v.abbinato_a_mano
}

function fonteLetta(id: string, lettura: LetturaVideoteca): boolean {
  if (id.startsWith('jf-')) return lettura.casaIntera
  if (id.startsWith('loc-')) return lettura.cartellaIntera
  // Il Drive di una volta: tolto, i suoi file non torneranno.
  return true
}

// Le righe da dimenticare. `salvati` sono i video salvati in Ciak su questo
// dispositivo: si guardano anche senza l'originale.
export function righeOrfane(voci: Iterable<VoceStreaming>, lettura: LetturaVideoteca, salvati: ReadonlySet<string> = new Set()): VoceStreaming[] {
  const orfane: VoceStreaming[] = []
  for (const v of voci) {
    const id = v.drive_file_id
    if (lettura.presenti.has(id) || salvati.has(id) || preziosa(v)) continue
    if (fonteLetta(id, lettura)) orfane.push(v)
  }
  return orfane
}
