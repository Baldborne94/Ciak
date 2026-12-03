import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toastCtx'
import { logFailure } from '../lib/logFailure'
import { parseYoutubeKey } from '../lib/youtubeKey'
import { clearCustomTrailer, getCustomTrailer, setCustomTrailer as setCustomTrailerDb } from '../lib/customTrailers'
import type { TmdbType } from '../lib/types'

// Il trailer della scheda di un titolo. Quello scelto da te vince su quello di
// TMDB, che a volte è sbagliato (i video del catalogo sono contributi aperti)
// o manca del tutto. Chi lo monta gli dà per chiave il titolo: passando a
// un'altra scheda riparte chiuso, senza il riquadro di quella di prima.
//
// Largo al più quanto una colonna di testo: a tutta pagina, al computer, era
// alto quasi uno schermo e spingeva cast ed episodi molto in basso.
export default function TrailerTitolo({
  tmdbId,
  mediaType,
  titolo,
  trailerTmdb,
}: {
  tmdbId: number
  mediaType: TmdbType
  titolo: string
  trailerTmdb: string | null
}) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [showTrailer, setShowTrailer] = useState(false)
  // Trailer scelto dall'utente: vince su quello di TMDB, che a volte è sbagliato
  // (i video del catalogo sono contributi aperti) o manca del tutto.
  const [customTrailer, setCustomTrailer] = useState<string | null>(null)
  const [editingTrailer, setEditingTrailer] = useState(false)
  const [trailerInput, setTrailerInput] = useState('')
  const [savingTrailer, setSavingTrailer] = useState(false)

  // Il trailer scelto dall'utente per questo titolo, se ce n'è uno.
  useEffect(() => {
    if (!user) return
    let annullata = false
    getCustomTrailer(user.id, tmdbId, mediaType)
      .then((k) => { if (!annullata) setCustomTrailer(k) })
      .catch(logFailure('trailer personalizzato non caricato'))
    return () => { annullata = true }
  }, [user, tmdbId, mediaType])

  async function salvaTrailer() {
    if (!user) return
    const key = parseYoutubeKey(trailerInput)
    if (!key) {
      showToast('Non riconosco questo link YouTube. Incolla l\'indirizzo del video.', 'error')
      return
    }
    setSavingTrailer(true)
    try {
      await setCustomTrailerDb(user.id, tmdbId, mediaType, key)
      setCustomTrailer(key)
      setEditingTrailer(false)
      setTrailerInput('')
      setShowTrailer(false)
      showToast('Trailer aggiornato.', 'success')
    } catch (e) {
      showToast(`Non sono riuscito a salvarlo: ${(e as Error).message}`, 'error')
    } finally {
      setSavingTrailer(false)
    }
  }

  async function ripristinaTrailer() {
    if (!user) return
    try {
      await clearCustomTrailer(user.id, tmdbId, mediaType)
      setCustomTrailer(null)
      setShowTrailer(false)
    } catch (e) {
      showToast(`Non sono riuscito a ripristinarlo: ${(e as Error).message}`, 'error')
    }
  }

  // Il tuo trailer vince su quello di TMDB.
  const trailerKey = customTrailer ?? trailerTmdb

  return (
    <section id="trailer" className="scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl tracking-wide text-zinc-100">
          🎬 Trailer
          {customTrailer && (
            <span className="ml-2 align-middle text-xs font-normal text-projector">
              scelto da te
            </span>
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${titolo} trailer italiano`)}`}
            target="_blank"
            rel="noreferrer"
            className="text-zinc-500 hover:text-projector"
          >
            Cercalo su YouTube →
          </a>
          {user && (
            <button
              onClick={() => {
                setTrailerInput('')
                setEditingTrailer((v) => !v)
              }}
              className="text-zinc-500 hover:text-projector"
            >
              {trailerKey ? '✏️ Non è quello giusto?' : '➕ Aggiungi il trailer'}
            </button>
          )}
          {customTrailer && (
            <button onClick={ripristinaTrailer} className="text-zinc-500 hover:text-projector">
              ↩️ Usa quello di TMDB
            </button>
          )}
        </div>
      </div>

      {editingTrailer && (
        <div className="mb-4 rounded-xl border border-theatre-700 bg-theatre-900/60 p-4">
          <label htmlFor="trailer-url" className="text-xs uppercase tracking-wider text-zinc-500">
            Link del video YouTube
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            <input
              id="trailer-url"
              value={trailerInput}
              onChange={(e) => setTrailerInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && salvaTrailer()}
              placeholder="https://www.youtube.com/watch?v=…"
              className="input-cine flex-1"
            />
            <button onClick={salvaTrailer} disabled={savingTrailer} className="btn-primary">
              {savingTrailer ? 'Salvo…' : 'Salva'}
            </button>
            <button onClick={() => setEditingTrailer(false)} className="btn-ghost">
              Annulla
            </button>
          </div>
          <p className="mt-2 text-xs text-zinc-600">
            Vale solo per te, e sostituisce il video che arriva da TMDB.
          </p>
        </div>
      )}
      {!trailerKey ? (
        <p className="text-sm text-zinc-500">
          Nessun trailer disponibile per questo titolo. Se lo trovi su YouTube, puoi
          aggiungerlo qui sopra.
        </p>
      ) : showTrailer ? (
        <div className="aspect-video w-full max-w-3xl overflow-hidden rounded-xl border border-theatre-800">
          <iframe
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1`}
            title="Trailer"
            className="h-full w-full"
            allow="autoplay; encrypted-media; fullscreen"
            allowFullScreen
          />
        </div>
      ) : (
        <button
          onClick={() => setShowTrailer(true)}
          className="group relative block aspect-video w-full max-w-3xl overflow-hidden rounded-xl border border-theatre-800"
        >
          <img
            src={`https://img.youtube.com/vi/${trailerKey}/hqdefault.jpg`}
            alt="Trailer"
            className="h-full w-full object-cover opacity-70 transition group-hover:opacity-90"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-curtain/90 text-2xl text-white shadow-reel transition group-hover:scale-110">
              ▶
            </span>
          </span>
        </button>
      )}
    </section>
  )
}
