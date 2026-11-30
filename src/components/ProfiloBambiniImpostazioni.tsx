import { useState, type FormEvent } from 'react'
import { useProfiloBambini } from '../lib/useProfiloBambini'
import { attivaProfilo, ETA_SCELTE, pinValido } from '../lib/profiloBambini'

// Nelle Impostazioni: il profilo bambini di questo dispositivo (vedi
// profiloBambini.ts). Si sceglie fino a che età, e un PIN di quattro cifre per
// uscirne; poi il dispositivo mostra solo la videoteca, coi titoli adatti.
export default function ProfiloBambiniImpostazioni() {
  const profilo = useProfiloBambini()
  const [eta, setEta] = useState<number>(10)
  const [pin, setPin] = useState('')
  const [conferma, setConferma] = useState('')
  const [errore, setErrore] = useState<string | null>(null)

  async function attiva(e: FormEvent) {
    e.preventDefault()
    if (!pinValido(pin)) return setErrore('Il PIN è di quattro cifre.')
    if (pin !== conferma) return setErrore('I due PIN non sono uguali.')
    await attivaProfilo(eta, pin)
  }

  return (
    <section aria-label="Profilo bambini" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5">
      <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">👧 Profilo bambini</h2>
      {profilo ? (
        <p className="text-sm text-zinc-300">È attivo su questo dispositivo, fino a {profilo.eta} anni. Si esce dalla fascia in cima alla pagina, col PIN.</p>
      ) : (
        <form onSubmit={(e) => void attiva(e)} className="space-y-3 text-sm">
          <p className="text-zinc-400">
            Per il tablet dei bambini: su questo dispositivo resta solo la videoteca, coi titoli adatti all’età secondo la classificazione di TMDB (quelli senza classificazione no). Gli altri dispositivi non cambiano.
          </p>
          <label className="block text-zinc-300">
            Fino a
            <select value={eta} onChange={(e) => setEta(Number(e.target.value))} className="input-cine ml-2 inline-block w-auto">
              {ETA_SCELTE.map((a) => (
                <option key={a} value={a}>
                  {a} anni
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="text-zinc-300">
              PIN per uscire
              <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value)} className="input-cine mt-1 block w-28" />
            </label>
            <label className="text-zinc-300">
              Di nuovo
              <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={conferma} onChange={(e) => setConferma(e.target.value)} className="input-cine mt-1 block w-28" />
            </label>
          </div>
          {errore && (
            <p role="alert" className="text-amber-300">
              {errore}
            </p>
          )}
          <button type="submit" className="btn-primary">
            Attiva su questo dispositivo
          </button>
        </form>
      )}
    </section>
  )
}
