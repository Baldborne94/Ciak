import { useState, type ReactNode } from 'react'
import { COLORE_TONO, type Tono } from '../lib/saluteVideoteca'

// Un controllo della pagina «Salute della videoteca»: cosa si è guardato,
// quanti ne ha trovati, e l'elenco con l'azione accanto a ogni voce. Senza
// niente da dire lo dice («✓»), invece di sparire: una sezione assente non si
// distingue da un controllo non fatto.

const PRIMI = 12

export default function SezioneSalute<T>({
  id,
  tono = 'avviso',
  icona,
  titolo,
  spiegazione,
  tuttoBene,
  voci,
  attesa,
  chiave,
  sopra,
  children,
}: {
  // L'àncora, per il riepilogo in cima alla pagina.
  id: string
  tono?: Tono
  icona: string
  titolo: string
  spiegazione: string
  // Cosa dire quando non c'è niente («Nessun file rotto»).
  tuttoBene: string
  voci: T[]
  // Il controllo non ha ancora finito (cosa sta facendo): niente «✓» prima del tempo.
  attesa?: string | null
  chiave: (v: T) => string
  // Ciò che sta fra la spiegazione e l'elenco: una scelta, un totale.
  sopra?: ReactNode
  children: (v: T) => ReactNode
}) {
  const [tutte, setTutte] = useState(false)
  const mostrate = tutte ? voci : voci.slice(0, PRIMI)
  return (
    <section id={id} aria-labelledby={`${id}-titolo`} className="scroll-mt-24 rounded-xl border border-theatre-800 bg-theatre-900/60 p-4">
      <h2 id={`${id}-titolo`} className="flex items-center gap-2 font-display text-xl text-zinc-100">
        <span aria-hidden="true">{icona}</span> {titolo}
        {voci.length > 0 && <span className={`rounded-full px-2 text-sm ${COLORE_TONO[tono]}`}>{voci.length}</span>}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">{spiegazione}</p>
      {sopra}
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
              // Il nome (il primo figlio) prende lo spazio che resta e si tronca:
              // lasciato alla sua larghezza, sul telefono un nome lungo mandava
              // il pulsante a capo e uno corto no, e le righe erano tutte diverse.
              <li key={chiave(v)} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm [&>:first-child]:min-w-[8rem] [&>:first-child]:flex-1">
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
