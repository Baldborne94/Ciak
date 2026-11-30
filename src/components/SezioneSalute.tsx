import { useId, useState, type ReactNode } from 'react'

// Un controllo della pagina «Salute della videoteca»: cosa si è guardato,
// quanti ne ha trovati, e l'elenco con l'azione accanto a ogni voce. Senza
// niente da dire lo dice («✓»), invece di sparire: una sezione assente non si
// distingue da un controllo non fatto.

const PRIMI = 12

export default function SezioneSalute<T>({
  icona,
  titolo,
  spiegazione,
  tuttoBene,
  voci,
  attesa,
  chiave,
  children,
}: {
  icona: string
  titolo: string
  spiegazione: string
  // Cosa dire quando non c'è niente («Nessun file rotto»).
  tuttoBene: string
  voci: T[]
  // Il controllo non ha ancora finito (cosa sta facendo): niente «✓» prima del tempo.
  attesa?: string | null
  chiave: (v: T) => string
  children: (v: T) => ReactNode
}) {
  const id = useId()
  const [tutte, setTutte] = useState(false)
  const mostrate = tutte ? voci : voci.slice(0, PRIMI)
  return (
    <section aria-labelledby={id} className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-4">
      <h2 id={id} className="flex items-center gap-2 font-display text-xl text-zinc-100">
        <span aria-hidden="true">{icona}</span> {titolo}
        {voci.length > 0 && <span className="rounded-full bg-amber-500/20 px-2 text-sm text-amber-300">{voci.length}</span>}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">{spiegazione}</p>
      {voci.length === 0 ? (
        <p className="mt-3 text-sm text-emerald-300" role="status">
          {attesa ?? `✓ ${tuttoBene}`}
        </p>
      ) : (
        <>
          {attesa && (
            <p className="mt-2 text-xs text-zinc-500" role="status">
              {attesa}
            </p>
          )}
          <ul className="mt-3 divide-y divide-theatre-800">
            {mostrate.map((v) => (
              <li key={chiave(v)} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                {children(v)}
              </li>
            ))}
          </ul>
          {voci.length > PRIMI && (
            <button type="button" onClick={() => setTutte((t) => !t)} className="mt-2 text-sm text-projector hover:underline">
              {tutte ? 'Mostra meno' : `Mostra tutti (${voci.length})`}
            </button>
          )}
        </>
      )}
    </section>
  )
}
