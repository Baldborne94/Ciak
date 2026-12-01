import { usePersistedState } from '../lib/usePersistedState'
import { CHIAVE_SENSIBILITA, SENSIBILITA_MAX, SENSIBILITA_MIN } from '../lib/sguardoMouse'

// Nelle Impostazioni: quanto gira lo sguardo nella Cineteca muovendo il mouse,
// per questo dispositivo (vedi sguardoMouse.ts). Ogni mouse e ogni schermo è
// diverso: quello del salotto può volerne meno di quello della scrivania.
export default function SguardoImpostazioni() {
  const [sensibilita, setSensibilita] = usePersistedState<number>(CHIAVE_SENSIBILITA, 1)
  return (
    <section aria-label="Lo sguardo nella Cineteca" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5">
      <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">🖱️ Lo sguardo nella Cineteca</h2>
      <label className="block text-sm text-zinc-300">
        Sensibilità del mouse su questo dispositivo: <strong className="tabular-nums text-zinc-100">×{sensibilita.toLocaleString('it-IT')}</strong>
        <input
          type="range"
          min={SENSIBILITA_MIN}
          max={SENSIBILITA_MAX}
          step={0.25}
          value={sensibilita}
          onChange={(e) => setSensibilita(Number(e.target.value))}
          className="mt-2 block w-full accent-projector"
        />
      </label>
      <p className="mt-1 text-sm text-zinc-400">Se la sala gira troppo, o troppo poco, quando ti guardi intorno col mouse. Vale tornando nella Cineteca.</p>
    </section>
  )
}
