import type { StatoRetro } from '../lib/useRetroCustodia'
import type { Disco } from '../lib/negozio'

// Il disco scelto in un cofanetto, accanto alla custodia: di cosa parla quel
// film, chi l'ha fatto, il suo trailer. Un cofanetto è più film, e prima se ne
// leggeva solo l'elenco: per sapere di cosa parlava il terzo bisognava aprirne
// la scheda altrove. Di un film in più parti, la trama è quella del film.

export default function DiscoScelto({
  disco: d,
  numero,
  totale,
  retro,
  onGuarda,
  onTrailer,
  onTutti,
}: {
  disco: Disco
  numero: number
  totale: number
  retro: StatoRetro
  onGuarda: () => void
  onTrailer: (chiave: string) => void
  onTutti: () => void
}) {
  const pronto = retro.stato === 'pronto' ? retro.retro : null
  const stato = d.stato === 'visto' ? '✓ Visto' : d.stato === 'riprendi' ? 'Lasciato a metà' : null
  const verbo = d.stato === 'riprendi' ? 'Riprendi' : d.stato === 'visto' ? 'Riguarda' : 'Guarda'
  const trama =
    pronto?.trama ||
    (!d.chiave
      ? 'Questo film non è riconosciuto: il catalogo non sa di cosa parla.'
      : retro.stato === 'pronto'
        ? 'Il catalogo non ha una trama per questo film.'
        : retro.stato === 'errore'
          ? 'Il catalogo non risponde: riprova tra poco.'
          : 'Leggo il retro…')
  return (
    <section aria-label={`Disco ${numero}: ${d.titolo}`} className="space-y-2 rounded-lg border border-theatre-800 bg-theatre-900/60 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-lg leading-tight text-zinc-100">
          {d.parte ?? d.titolo}
          {d.anno && !d.parte && <span className="text-zinc-500"> · {d.anno.slice(0, 4)}</span>}
        </p>
        <button type="button" onClick={onTutti} className="text-xs text-zinc-400 hover:text-projector">
          {d.parte ? '← Tutte le parti' : '← Tutto il cofanetto'}
        </button>
      </div>
      <p className="text-xs text-zinc-500">
        {[`Disco ${numero} di ${totale}`, pronto?.durata ? `${pronto.durata} min` : null, stato].filter(Boolean).join(' · ')}
      </p>
      {pronto?.slogan && <p className="italic text-sky-200">{pronto.slogan}</p>}
      {d.registi && d.registi.length > 0 && <p className="text-zinc-300">Regia di {d.registi.slice(0, 2).join(', ')}</p>}
      {d.attori && d.attori.length > 0 && <p className="text-zinc-400">Con {d.attori.slice(0, 3).join(', ')}</p>}
      <p aria-label="Trama del disco" className="max-h-40 overflow-y-auto pr-1 leading-relaxed text-zinc-300">
        {trama}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onGuarda} className="btn-primary">
          ▶ {verbo} {d.parte ? 'questa parte' : 'questo film'}
        </button>
        {pronto?.trailer && (
          <button type="button" onClick={() => onTrailer(pronto.trailer as string)} className="btn-ghost">
            🎬 Guarda il trailer
          </button>
        )}
      </div>
    </section>
  )
}
