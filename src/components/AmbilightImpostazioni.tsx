import { CHIAVE_AMBILIGHT } from '../lib/ambilight'
import { usePersistedState } from '../lib/usePersistedState'

export default function AmbilightImpostazioni() {
  const [acceso, setAcceso] = usePersistedState<boolean>(CHIAVE_AMBILIGHT, false)
  return (
    <section aria-label="Ambilight del lettore" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5">
      <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">Ambilight del lettore</h2>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-zinc-300">
        <input
          type="checkbox"
          checked={acceso === true}
          onChange={(e) => setAcceso(e.target.checked)}
          aria-describedby="ambilight-descrizione"
          className="mt-1 h-4 w-4 accent-projector"
        />
        Attiva l’Ambilight su questo dispositivo
      </label>
      <p id="ambilight-descrizione" className="mt-1 pl-7 text-sm text-zinc-400">
        Un alone dietro il video segue i colori della scena. Lascialo spento per favorire la fluidità.
        Le luci della Videoteca 3D restano invariate.
      </p>
      <p className="mt-2 pl-7 text-sm text-zinc-400">
        L’effetto resta spento a schermo intero, con le animazioni ridotte e per i video 4K del server di casa.
      </p>
    </section>
  )
}
