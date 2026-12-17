// Le funzioni di api/, col nome con cui il browser le chiama (/api/<nome>).
// Una funzione nuova in api/ si aggiunge qui: lo controlla funzioni.test.ts.

import checkReleases from '../api/check-releases'
import copertinaGioco from '../api/copertina-gioco'
import riassunto from '../api/riassunto'
import sagaOrder from '../api/saga-order'
import sigle from '../api/sigle'
import statoBackup from '../api/stato-backup'
import sottotitoli from '../api/sottotitoli'
import tmdb from '../api/tmdb'
import type { Funzione } from './ciak'

export const funzioni: Record<string, Funzione> = {
  'check-releases': checkReleases as Funzione,
  'copertina-gioco': copertinaGioco as Funzione,
  riassunto: riassunto as Funzione,
  'saga-order': sagaOrder as Funzione,
  sigle: sigle as Funzione,
  'stato-backup': statoBackup,
  sottotitoli: sottotitoli as Funzione,
  tmdb: tmdb as Funzione,
}
