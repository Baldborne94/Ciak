import { usePersistedState } from '../lib/usePersistedState'
import { CHIAVE_CONVERSIONE_4K } from '../lib/conversione4k'

// Nelle Impostazioni: «Converti in 4K», per questo dispositivo (vedi
// conversione4k.ts). Spenta di partenza: un 4K che il browser non legge si
// converte a 1080p, che ogni NAS regge. Chi ha acceso l'accelerazione
// hardware in Jellyfin può tenerlo in 4K; chi non l'ha, accendendola qui,
// vedrebbe il film fermarsi a caricare, e per questo lo si dice accanto.
export default function Conversione4kImpostazioni() {
  const [accesa, setAccesa] = usePersistedState<boolean>(CHIAVE_CONVERSIONE_4K, false)
  return (
    <section aria-label="Conversione in 4K" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5">
      <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">📺 Conversione in 4K</h2>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-zinc-300">
        <input type="checkbox" checked={accesa} onChange={(e) => setAccesa(e.target.checked)} className="mt-1 h-4 w-4 accent-projector" />
        <span>
          Converti in 4K
          <span className="mt-1 block text-zinc-400">
            Un video del server di casa che questo browser non legge viene convertito: di solito a 1080p, con questa scelta alla misura del file, fino al 4K. Serve
            l’accelerazione hardware accesa in Jellyfin (Intel QuickSync): senza, il film si ferma a caricare. Il server ne regge uno alla volta, e la scelta vale su questo
            dispositivo dal prossimo film che apri.
          </span>
        </span>
      </label>
    </section>
  )
}
