import { useState } from 'react'
import { sigla, type EpisodioVideoteca } from '../lib/videoteca'
import type { EpisodioTrovato } from '../lib/ricercaVideoteca'

const PASSO = 40

export function EpisodiTrovati({ episodi, onApri }: {
  episodi: EpisodioTrovato[]
  onApri: (serie: string, episodio: EpisodioVideoteca) => void
}) {
  const [limite, setLimite] = useState(PASSO)
  if (!episodi.length) return null
  return (
    <section className="mt-6">
      <h2 className="mb-3 font-display text-xl text-zinc-100">Episodi trovati ({episodi.length})</h2>
      <ul className="divide-y divide-theatre-800 rounded-2xl border border-theatre-800 bg-theatre-900/40">
        {episodi.slice(0, limite).map(({ serie, episodio, titolo }) => (
          <li key={episodio.id}>
            <button type="button" className="flex w-full items-center gap-3 p-4 text-left hover:text-projector" onClick={() => onApri(serie, episodio)}>
              <span aria-hidden="true" className="text-projector">▶</span>
              <span className="min-w-0 break-words">
                <strong>{serie}</strong> · {[sigla(episodio), titolo].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {limite < episodi.length && (
        <button type="button" className="mt-3 text-projector" onClick={() => setLimite(limite + PASSO)}>Mostra altri episodi</button>
      )}
    </section>
  )
}
