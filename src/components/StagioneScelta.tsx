import type { StatoEpisodi } from '../lib/useEpisodiStagione'
import type { BucoStagione } from '../lib/stagioniTmdb'
import { descriviMancanti } from '../lib/stagioniTmdb'
import { nomeStagione, type Disco } from '../lib/negozio'

// Il disco di una stagione scelto nella custodia di una serie: nel libretto,
// come in un cofanetto vero, la stagione, a che punto si è e l'elenco degli
// episodi coi titoli, il prossimo da vedere segnato. Niente trame: il libretto
// di una stagione non deve raccontare come va a finire.

// «S2E3» → 3.
const numeroEpisodio = (sigla: string | null) => {
  const m = /E(\d+)/i.exec(sigla ?? '')
  return m ? Number(m[1]) : null
}

export default function StagioneScelta({
  disco: d,
  numero,
  totale,
  episodi,
  buco,
  onGuarda,
  onTutte,
}: {
  disco: Disco
  numero: number
  totale: number
  episodi: StatoEpisodi
  buco?: BucoStagione
  onGuarda: () => void
  onTutte: () => void
}) {
  const prossimo = d.stato === 'visto' ? null : numeroEpisodio(d.episodio)
  const verbo = d.stato === 'riprendi' ? `Riprendi ${d.episodio}` : d.stato === 'visto' ? 'Riguarda' : `Guarda ${d.episodio ?? ''}`.trim()
  return (
    <section aria-label={`Disco ${numero}: ${nomeStagione(d.stagione)}`} className="space-y-2 rounded-lg border border-theatre-800 bg-theatre-900/60 p-2">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <p className="font-display text-base leading-tight text-zinc-100">{nomeStagione(d.stagione)}</p>
        <button type="button" onClick={onTutte} className="text-zinc-400 hover:text-projector">
          ← Tutte le stagioni
        </button>
      </div>
      <p className="text-zinc-500">
        {[`Disco ${numero} di ${totale}`, d.stato === 'visto' ? '✓ Vista' : d.episodio ? `da qui: ${d.episodio}${d.stato === 'riprendi' ? ', lasciato a metà' : ''}` : null].filter(Boolean).join(' · ')}
      </p>
      {buco && <p className="text-amber-300">⚠ {buco.nellaCartella === 0 ? 'Uscita, ma nella cartella non c’è' : descriviMancanti(buco.mancanti)}</p>}
      {episodi.stato === 'pronto' && episodi.episodi.length > 0 ? (
        <ol aria-label="Episodi della stagione" className="max-h-32 space-y-0.5 overflow-y-auto pr-1">
          {episodi.episodi.map((e) => (
            <li key={e.id} aria-current={e.episodeNumber === prossimo ? 'true' : undefined} className={e.episodeNumber === prossimo ? 'font-semibold text-projector' : 'text-zinc-300'}>
              <span className="tabular-nums text-zinc-500">{e.episodeNumber}.</span> {e.name}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-zinc-500">{episodi.stato === 'leggo' ? 'Leggo gli episodi…' : episodi.stato === 'errore' ? 'Il catalogo non risponde: gli episodi non si leggono.' : 'Il catalogo non conosce gli episodi di questa stagione.'}</p>
      )}
      <button type="button" onClick={onGuarda} className="btn-primary px-3 py-1.5 text-xs">
        ▶ {verbo}
      </button>
    </section>
  )
}
