import { Link } from 'react-router-dom'
import { posterUrl } from '../lib/tmdb'
import { etichettaGuarda } from '../lib/streaming'
import type { FilmAMeta } from '../lib/filmAMeta'
import type { VideoYoutube } from '../lib/useYoutubeDellaVideoteca'
import { titoloYoutube } from '../lib/youtube'
import { statoPerLettore } from '../lib/maratona'

// Un film lasciato a metà nella videoteca, nel «Riprendi a guardare» della
// Sala: la locandina porta alla scheda (come per le serie), il pulsante
// riparte da dove ci si era fermati. Il ✕ lo toglie dalla fila senza segnarlo
// visto: un film cominciato per sbaglio non va nel diario.
// Un video di YouTube non ha una scheda: la copertina fa partire il video.
export default function FilmDaRiprendere({ film, onTogli, youtube }: { film: FilmAMeta; onTogli: () => void; youtube?: VideoYoutube }) {
  const { voce, progresso } = film
  const tubo = film.youtube === true
  const titolo = tubo ? (youtube?.titolo ?? titoloYoutube(voce.nome_file ?? 'Video')) : (voce.titolo ?? voce.nome_file ?? 'Film')
  const poster = tubo ? (youtube?.copertina ?? null) : posterUrl(voce.poster_path)
  // Un video di una cartella di YouTube porta la sua coda: finito, parte il prossimo.
  const guarda = { to: `/streaming/${voce.drive_file_id}`, state: statoPerLettore({ id: voce.drive_file_id, titolo, file: voce.nome_file ?? undefined }, youtube?.coda) }
  return (
    <div className="group/card relative w-40 shrink-0 overflow-hidden rounded-xl border border-theatre-800 bg-theatre-900 transition hover:-translate-y-1 hover:border-projector/40">
      <button
        type="button"
        aria-label={`Togli ${titolo} da Riprendi a guardare`}
        title="Togli dalla fila (non lo segna visto)"
        onClick={onTogli}
        className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-theatre-950/85 text-sm text-zinc-300 backdrop-blur transition hover:bg-theatre-800 hover:text-curtain-light focus-visible:opacity-100 group-hover/card:opacity-100 mouse:opacity-0 tocco:h-9 tocco:w-9 tocco:text-base"
      >
        ✕
      </button>
      <Link {...(tubo ? guarda : { to: `/title/movie/${voce.tmdb_id}` })} className="block">
        <div className="aspect-[2/3] w-full overflow-hidden bg-theatre-800">
          {poster ? (
            <img src={poster} alt={titolo} loading="lazy" className="h-full w-full object-cover transition group-hover/card:scale-105" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl opacity-30">{tubo ? '▶️' : '🎞️'}</div>
          )}
        </div>
        <div className="p-2">
          <p className="line-clamp-1 text-sm font-semibold text-zinc-100">{titolo}</p>
          <p className="text-xs text-projector">{tubo ? 'YouTube' : 'Film'} · lasciato a metà</p>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-theatre-800">
            <div className="h-full rounded-full bg-projector" style={{ width: `${Math.round(progresso * 100)}%` }} />
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-500">{Math.round(progresso * 100)}% visto</p>
        </div>
      </Link>
      <div className="px-2 pb-2">
        <Link
          {...guarda}
          className="btn-primary block w-full py-1.5 text-center text-sm"
        >
          {etichettaGuarda(voce)}
        </Link>
      </div>
    </div>
  )
}
