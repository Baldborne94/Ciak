import CopertinaCustodia from './CopertinaCustodia'
import type { Custodia } from '../lib/negozio'
import type { VoceGriglia } from '../lib/grigliaVideoteca'

// La videoteca come una parete di locandine, invece di righe da gestore di
// file: copertine grandi (le stesse della Cineteca, mosaico e logo dei
// cofanetti compresi), l'avanzamento sulla locandina, «▶» al passaggio, la
// qualità in un bollino. Un film parte col clic; una serie o una saga si apre
// (episodi, film) in una finestra.

export function GrigliaVideoteca({ voci, onApri }: { voci: VoceGriglia[]; onApri: (c: Custodia) => void }) {
  return (
    <ul aria-label="Locandine della videoteca" className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {voci.map((v) => (
        <li key={v.custodia.id}>
          <Locandina voce={v} onApri={onApri} />
        </li>
      ))}
    </ul>
  )
}

// Una locandina, anche nelle file della vetrina.
export function Locandina({
  voce: { custodia: c, progresso, nota, qualita },
  onApri,
  parteSubito = false,
}: {
  voce: VoceGriglia
  onApri: (c: Custodia) => void
  // Nella vetrina anche una serie parte subito, dal suo episodio.
  parteSubito?: boolean
}) {
  const parte = parteSubito || c.tipo === 'film'
  const quanti = c.tipo === 'cofanetto' ? `${c.dischi.length} film` : c.tipo === 'serie' && c.dischi.length > 1 ? `${c.dischi.length} stagioni` : null
  return (
    <button
      type="button"
      onClick={() => onApri(c)}
      aria-label={`${c.titolo}${c.anno ? ` (${c.anno.slice(0, 4)})` : ''}${nota ? ` · ${nota}` : ''}`}
      className="group block w-full text-left outline-none"
    >
      <span className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-theatre-800 shadow-lg ring-projector transition duration-200 group-hover:-translate-y-1 group-hover:shadow-2xl group-focus-visible:ring-4">
        <CopertinaCustodia custodia={c} misura="w342" />
        {/* Al passaggio: il velo e il «▶» (un film parte, il resto si apre). */}
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100 group-focus-visible:bg-black/40 group-focus-visible:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-projector text-xl text-theatre-950 shadow-lg">{parte ? '▶' : '☰'}</span>
        </span>
        <span className="absolute right-1.5 top-1.5 flex flex-col items-end gap-1">
          {qualita && <span className="rounded bg-black/75 px-1.5 text-[10px] font-bold leading-4 text-zinc-100">{qualita}</span>}
          {quanti && <span className="rounded bg-curtain/90 px-1.5 text-[10px] font-bold leading-4 text-white">{quanti}</span>}
        </span>
        {c.disco.stato === 'visto' && c.tipo === 'film' && <span className="absolute left-1.5 top-1.5 rounded-full bg-black/75 px-1.5 text-xs text-emerald-300">✓</span>}
        {progresso !== null && progresso > 0 && (
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-black/60">
            <span className="block h-full bg-projector" style={{ width: `${Math.round(Math.min(1, progresso) * 100)}%` }} />
          </span>
        )}
      </span>
      <span className="mt-2 block truncate text-sm font-medium text-zinc-100 group-hover:text-projector">{c.titolo}</span>
      <span className="block truncate text-xs text-zinc-500">{[c.anno?.slice(0, 4), nota].filter(Boolean).join(' · ')}</span>
    </button>
  )
}
