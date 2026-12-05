import { eYoutube } from '../lib/youtube'
import { posterUrl } from '../lib/tmdb'
import { taglia } from '../lib/filmOffline'
import type { VideoFile } from '../lib/fileVideo'
import type { VoceStreaming } from '../lib/streaming'
import { bollinoQualita, qualitaDaNome } from '../lib/qualitaVideo'
import { durataLeggibile } from '../lib/commesso'
import { problemaFilm } from '../lib/videoteca'

// «video/x-matroska» → «MKV»: il sottotipo MIME è poco leggibile.
function formato(mime: string): string {
  const sotto = mime.replace('video/', '')
  if (sotto === 'x-matroska') return 'MKV'
  if (sotto === 'x-msvideo') return 'AVI'
  if (sotto === 'quicktime') return 'MOV'
  return sotto.replace(/^x-/, '').toUpperCase()
}

// Un film della videoteca: locandina, titolo, ciò che serve per sceglierlo
// (anno, durata, genere, la qualità) e avanzamento, con «▶ Guarda» e ✎ per
// scegliere il titolo. Formato, peso e nome del file interessano quando
// qualcosa non va: stanno nel suggerimento e nella «Salute», non nella riga.
// Lo stesso nell'elenco e dentro la cartella di una saga.
export default function FilmVideoteca({
  video,
  voce,
  nome,
  anno,
  durata = null,
  genere = null,
  scaricato,
  miniatura = null,
  inAttesa = false,
  onApri,
  onScegli,
}: {
  video: VideoFile
  voce: VoceStreaming | undefined
  nome: string
  anno: string | null
  // Minuti, quando si sanno (dal lettore o dal catalogo).
  durata?: number | null
  // Il primo genere, già in parole.
  genere?: string | null
  scaricato: boolean
  // Un video di YouTube: la sua miniatura, e niente titolo da scegliere su TMDB.
  miniatura?: string | null
  // I titoli riconosciuti non sono ancora arrivati: «non riconosciuto» sarebbe falso.
  inAttesa?: boolean
  onApri: () => void
  onScegli: () => void
}) {
  const avanzamento = voce?.durata ? Math.min(1, voce.posizione / voce.durata) : 0
  const daRiprendere = avanzamento > 0.02 && !voce?.visto_il
  const qualita = bollinoQualita(qualitaDaNome(video.name))
  const tubo = eYoutube(video)
  return (
    <div className="flex items-center">
      <button onClick={onApri} title={[video.name, formato(video.mimeType), taglia(video.size)].filter(Boolean).join(' · ')} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition hover:bg-theatre-800/60">
        {voce?.poster_path ? (
          <img src={posterUrl(voce.poster_path, 'w185') ?? undefined} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded object-cover" />
        ) : miniatura ? (
          <img src={miniatura} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded object-cover" />
        ) : tubo ? (
          <span className="flex h-14 w-10 shrink-0 items-center justify-center text-xl">▶️</span>
        ) : (
          <span className="flex h-14 w-10 shrink-0 items-center justify-center text-xl">{scaricato ? '📱' : '🎬'}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-zinc-100">{nome}</span>
          <span className="flex items-center gap-2 truncate text-xs text-zinc-500">
            <span className="truncate">{[anno, durata ? durataLeggibile(durata) : null, genere, voce?.visto_il ? '✓ Visto' : null, scaricato ? 'Offline' : null].filter(Boolean).join(' · ')}</span>
            {qualita && <span className="shrink-0 rounded border border-zinc-600 px-1 text-[10px] font-semibold leading-4 text-zinc-300">{qualita}</span>}
          </span>
          {!tubo && !inAttesa && problemaFilm(voce) && <span className="block truncate text-xs text-amber-400">⚠ {problemaFilm(voce)}</span>}
          {daRiprendere && (
            <span className="mt-1 block h-1 overflow-hidden rounded bg-theatre-800" aria-hidden="true">
              <span className="block h-full bg-projector" style={{ width: `${Math.round(avanzamento * 100)}%` }} />
            </span>
          )}
        </span>
        <span className="shrink-0 text-projector">{daRiprendere ? '▶ Riprendi' : '▶ Guarda'}</span>
      </button>
      {/* Un video di YouTube non ha un titolo di TMDB da scegliere. */}
      {!tubo && (
        <button
          type="button"
          onClick={onScegli}
          // Senza il titolo nel nome: chi cerca la riga del film trova la riga.
          aria-label="Scegli il titolo"
          title={voce?.tmdb_id ? 'Non è questo? Scegli il titolo' : 'Scegli il titolo'}
          className="shrink-0 px-3 py-3 text-zinc-500 transition hover:text-projector"
        >
          ✎
        </button>
      )}
    </div>
  )
}
