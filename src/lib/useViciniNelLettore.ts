import { useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { titoloDaMostrare, type VoceStreaming } from './streaming'
import { sigla } from './videoteca'
import { posizioneInCoda, statoPerLettore, vicinoInCoda, type FilmInCoda } from './maratona'

// Ciò che viene prima e dopo nel lettore: l'episodio della serie (dall'archivio)
// o, fuori da una serie, il film della saga da cui si è partiti (la coda della
// maratona, vedi maratona.ts). Un posto solo per i pulsanti ⏮ ⏭, la tastiera,
// la schermata di blocco del telefono e il «Prossimo» a fine video.

export interface Vicino {
  tipo: 'episodio' | 'film'
  // «S1E2» per un episodio, il titolo per un film.
  etichetta: string
}

export function useViciniNelLettore(fileId: string, serie: { prossimo: VoceStreaming | null; precedente: VoceStreaming | null }, coda: FilmInCoda[] | undefined) {
  const navigate = useNavigate()
  const filmDopo = useMemo(() => vicinoInCoda(coda, fileId, 1), [coda, fileId])
  const filmPrima = useMemo(() => vicinoInCoda(coda, fileId, -1), [coda, fileId])
  // La serie vince: un episodio non sta in una saga di film.
  const dopo = serie.prossimo ? null : filmDopo
  const prima = serie.precedente ? null : filmPrima

  const apri = useCallback(
    (episodio: VoceStreaming | null, film: FilmInCoda | null) => {
      if (episodio) {
        navigate(`/streaming/${episodio.drive_file_id}`, {
          state: { titolo: titoloDaMostrare(episodio) ?? undefined, file: episodio.nome_file ?? undefined },
        })
      } else if (film) navigate(`/streaming/${film.id}`, { state: statoPerLettore(film, coda) })
    },
    [navigate, coda],
  )
  const vaiAlProssimo = useCallback(() => apri(serie.prossimo, dopo), [apri, serie.prossimo, dopo])
  const vaiAlPrecedente = useCallback(() => apri(serie.precedente, prima), [apri, serie.precedente, prima])

  const vicino = (episodio: VoceStreaming | null, film: FilmInCoda | null): Vicino | null =>
    episodio ? { tipo: 'episodio', etichetta: sigla(episodio) ?? '' } : film ? { tipo: 'film', etichetta: film.titolo } : null

  return {
    prossimo: vicino(serie.prossimo, dopo),
    precedente: vicino(serie.precedente, prima),
    // Per il riquadro di fine film: il titolo e a che punto della maratona.
    filmDopo: dopo ? { titolo: dopo.titolo, posizione: posizioneInCoda(coda, dopo.id) ?? '' } : null,
    vaiAlProssimo,
    vaiAlPrecedente,
  }
}
