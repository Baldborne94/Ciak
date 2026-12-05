import ProssimoEpisodio from './ProssimoEpisodio'
import { useEpisodiStagione } from '../lib/useEpisodiStagione'
import { sigla } from '../lib/videoteca'
import type { VoceStreaming } from '../lib/streaming'

const STILL = 'https://image.tmdb.org/t/p/w300'

// In alto a destra sopra il video, lontano dalla barra: «Salta sigla» e
// «Rivedi la sigla» (vedi useSigleLettore). L'episodio dopo sta in basso a
// destra, sopra la barra del tempo, col titolo e il fotogramma presi dal
// catalogo (la stagione si chiede una volta e resta per la visita).
export default function ComandiSigla({
  saltaInVista,
  onSalta,
  rivedi,
  onRivedi,
  prossimo,
  filmDopo = null,
  finito,
  onProssimo,
}: {
  saltaInVista: boolean
  onSalta: () => void
  // Saltata da sola: «↩ Rivedi la sigla» per qualche secondo.
  rivedi: boolean
  onRivedi: () => void
  // Il prossimo episodio, quando è il momento di proporlo.
  prossimo: Pick<VoceStreaming, 'tmdb_id' | 'media_type' | 'stagione' | 'episodio'> | null
  // Fuori da una serie, il film dopo nella maratona della saga (vedi maratona.ts).
  filmDopo?: { titolo: string; posizione: string } | null
  finito: boolean
  onProssimo: () => void
}) {
  const etichetta = prossimo ? sigla(prossimo) : null
  const tvId = prossimo?.media_type === 'tv' ? prossimo.tmdb_id : null
  const stagione = useEpisodiStagione(tvId, prossimo?.stagione, prossimo !== null)
  const episodio = stagione.stato === 'pronto' ? stagione.episodi.find((e) => e.episodeNumber === prossimo?.episodio) : undefined
  return (
    <>
      <div className="absolute right-2 top-2 flex flex-col items-end gap-2">
        {saltaInVista && (
          <button type="button" onClick={onSalta} className="rounded-xl bg-theatre-950/90 px-3 py-1.5 text-sm text-zinc-100 shadow-reel">
            ⏭ Salta sigla
          </button>
        )}
        {rivedi && (
          <button type="button" onClick={onRivedi} className="rounded-xl bg-theatre-950/90 px-3 py-1.5 text-sm text-zinc-100 shadow-reel">
            ↩ Rivedi la sigla
          </button>
        )}
      </div>
      {(etichetta || filmDopo) && (
        // Sopra i comandi del browser in fondo al video.
        <div className="absolute bottom-16 right-2 sm:right-4">
          {etichetta ? (
            <ProssimoEpisodio etichetta={etichetta} finito={finito} onVai={onProssimo} titolo={episodio?.name ?? null} immagine={episodio?.stillPath ? `${STILL}${episodio.stillPath}` : null} />
          ) : (
            filmDopo && <ProssimoEpisodio cosa="film" etichetta={filmDopo.posizione} finito={finito} onVai={onProssimo} titolo={filmDopo.titolo} />
          )}
        </div>
      )}
    </>
  )
}
