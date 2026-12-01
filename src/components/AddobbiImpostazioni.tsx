import { usePersistedState } from '../lib/usePersistedState'
import { CHIAVE_ADDOBBI } from '../lib/stagioneCineteca'

// Nelle Impostazioni: gli addobbi di stagione della Cineteca (vedi
// stagioneCineteca.ts). A Halloween e a Natale l'espositore dei consigliati
// diventa quello della festa: chi preferisce il suo, tutto l'anno, li spegne.
export default function AddobbiImpostazioni() {
  const [accesi, setAccesi] = usePersistedState<boolean>(CHIAVE_ADDOBBI, true)
  return (
    <section aria-label="Addobbi di stagione" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5">
      <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">🎄 Addobbi di stagione</h2>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-zinc-300">
        <input type="checkbox" checked={accesi} onChange={(e) => setAccesi(e.target.checked)} className="mt-1 h-4 w-4 accent-projector" />
        <span>
          Addobba la Cineteca per le feste
          <span className="mt-1 block text-zinc-400">
            A Halloween (ottobre) e a Natale (dicembre, fino all’Epifania) l’espositore dei consigliati mostra i titoli della festa e i neon cambiano colore. Spento, resta
            tutto l’anno l’espositore coi tuoi consigliati.
          </span>
        </span>
      </label>
    </section>
  )
}
