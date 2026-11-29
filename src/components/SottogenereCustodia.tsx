import { useId, useState } from 'react'
import { proposteSottogeneri, sottogenereAutomatico } from '../lib/sottogeneri'
import type { Custodia } from '../lib/negozio'

// Il sottogenere di una custodia, e la scelta a mano: dove Ciak sbaglia o non
// trova niente fra le parole chiave di TMDB, lo decide chi ha la videoteca.
// Uno solo, perché è lo scaffale in cui il titolo sta. Lo si sceglie fra
// quelli del suo genere o lo si scrive («Giallo all'italiana»); «Automatico»
// torna a quello di Ciak.

export default function SottogenereCustodia({ custodia: c, onSalva }: { custodia: Custodia; onSalva: (sottogenere: string | null) => Promise<void> }) {
  const [aperto, setAperto] = useState(false)
  const [scelta, setScelta] = useState<string | null>(c.sottogenere ?? null)
  const [altro, setAltro] = useState('')
  const [salvo, setSalvo] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const idAltro = useId()

  // Ciò che Ciak troverebbe da solo, fra tutti i generi del titolo.
  const automatico = c.generi.map((g) => sottogenereAutomatico(g, c.parole)).find((s) => s) ?? null
  const proposte = proposteSottogeneri(c.generi)
  // Uno scritto a mano che non è fra le proposte resta fra le voci.
  const voci = c.sottogenere && !proposte.includes(c.sottogenere) ? [c.sottogenere, ...proposte] : proposte

  async function salva(valore: string | null) {
    setSalvo(true)
    setErrore(null)
    try {
      await onSalva(valore)
      setAperto(false)
    } catch (e) {
      setErrore(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvo(false)
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-zinc-300">
        Sottogenere:{' '}
        {c.sottogenere ? (
          <>
            <strong>{c.sottogenere}</strong> <span className="text-zinc-500">(scelto da te)</span>
          </>
        ) : automatico ? (
          <>
            <strong>{automatico}</strong> <span className="text-zinc-500">(dalle parole chiave di TMDB)</span>
          </>
        ) : (
          <span className="text-zinc-500">nessuno</span>
        )}{' '}
        {!aperto && c.chiavi.length > 0 && (
          <button
            type="button"
            onClick={() => {
              // Si riparte da quello salvato: dopo un salvataggio la custodia è cambiata.
              setScelta(c.sottogenere ?? null)
              setAltro('')
              setAperto(true)
            }}
            className="text-projector underline-offset-2 hover:underline"
          >
            ✎ Scegli
          </button>
        )}
      </p>
      {aperto && (
        <form
          className="space-y-2 rounded-lg border border-theatre-700 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            void salva(altro.trim() || scelta)
          }}
        >
          <fieldset>
            <legend className="mb-1 text-xs text-zinc-400">In quale scaffale sta?</legend>
            <div className="flex flex-wrap gap-1">
              {[null, ...voci].map((v) => (
                <button
                  key={v ?? ''}
                  type="button"
                  aria-pressed={scelta === v && !altro.trim()}
                  onClick={() => {
                    setScelta(v)
                    setAltro('')
                  }}
                  className={`rounded-full border px-2 py-0.5 text-xs ${scelta === v && !altro.trim() ? 'border-projector bg-projector/20 text-projector' : 'border-theatre-700 text-zinc-300 hover:text-zinc-100'}`}
                >
                  {v ?? `Automatico${automatico ? ` (${automatico})` : ''}`}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex items-center gap-2">
            <label htmlFor={idAltro} className="shrink-0 text-xs text-zinc-400">
              Oppure scrivilo
            </label>
            <input
              id={idAltro}
              value={altro}
              maxLength={60}
              onChange={(e) => setAltro(e.target.value)}
              placeholder="Giallo all’italiana…"
              className="min-w-0 flex-1 rounded border border-theatre-700 bg-theatre-900 px-2 py-1 text-xs text-zinc-200"
            />
          </div>
          {errore && (
            <p role="alert" className="text-xs text-red-300">
              Non sono riuscito a salvarlo: {errore}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={salvo} className="btn-primary px-3 py-1 text-xs">
              {salvo ? 'Salvo…' : 'Salva'}
            </button>
            <button type="button" onClick={() => setAperto(false)} className="btn-ghost px-3 py-1 text-xs">
              Annulla
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
