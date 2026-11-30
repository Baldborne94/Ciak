import { useState } from 'react'
import { getSeason } from '../lib/tmdb'
import { aiFetch } from '../lib/aiClient'
import { logFailure } from '../lib/logFailure'
import { episodiPrecedenti, haPuntatePrecedenti, riassuntoSalvato, salvaRiassunto, stagioniDaChiedere } from '../lib/puntatePrecedenti'
import type { VoceStreaming } from '../lib/streaming'

// «Nelle puntate precedenti», sotto il lettore di un episodio: chi riprende
// una serie dopo settimane si fa raccontare la storia fin qui (vedi
// puntatePrecedenti.ts). Solo a richiesta: costa un credito AI, e chi si
// ricorda tutto non lo vuole vedere.

type Stato = { tipo: 'fermo' } | { tipo: 'cerco' } | { tipo: 'pronto'; testo: string } | { tipo: 'errore'; messaggio: string }

export default function PuntatePrecedenti({ voce }: { voce: VoceStreaming | null }) {
  const [stato, setStato] = useState<Stato>({ tipo: 'fermo' })
  if (!voce || !haPuntatePrecedenti(voce)) return null
  const tmdbId = voce.tmdb_id as number
  const stagione = voce.stagione as number
  const episodio = voce.episodio as number

  async function racconta() {
    const salvato = riassuntoSalvato(tmdbId, stagione, episodio)
    if (salvato) return setStato({ tipo: 'pronto', testo: salvato })
    setStato({ tipo: 'cerco' })
    try {
      const stagioni = await Promise.all(stagioniDaChiedere(stagione).map(async (numero) => ({ numero, episodi: await getSeason(tmdbId, numero) })))
      const episodi = episodiPrecedenti(stagioni, stagione, episodio)
      if (episodi.length === 0) {
        return setStato({ tipo: 'errore', messaggio: 'TMDB non ha le trame degli episodi prima di questo: non c’è niente da riassumere.' })
      }
      const { riassunto } = await aiFetch<{ riassunto: string }>('/api/riassunto', { serie: voce?.titolo ?? '', stagione, episodio, episodi })
      salvaRiassunto(tmdbId, stagione, episodio, riassunto)
      setStato({ tipo: 'pronto', testo: riassunto })
    } catch (e) {
      logFailure('Nelle puntate precedenti')(e)
      setStato({ tipo: 'errore', messaggio: e instanceof Error ? e.message : 'Il riassunto non è arrivato. Riprova.' })
    }
  }

  if (stato.tipo === 'pronto') {
    return (
      <section aria-label="Nelle puntate precedenti" className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl tracking-wide text-zinc-100">📺 Nelle puntate precedenti</h2>
          <button onClick={() => setStato({ tipo: 'fermo' })} className="text-sm text-zinc-400 hover:text-zinc-200">
            Chiudi
          </button>
        </div>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-200">{stato.testo}</p>
        <p className="mt-2 text-xs text-zinc-500">Riassunto di Claude dalle trame di TMDB degli episodi già visti: niente su quelli dopo.</p>
      </section>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={() => void racconta()} disabled={stato.tipo === 'cerco'} className="btn-ghost" title="Un riassunto della storia fin qui, senza anticipazioni. Usa un credito AI (la seconda volta no).">
        {stato.tipo === 'cerco' ? 'Riassumo…' : '📺 Nelle puntate precedenti'}
      </button>
      {stato.tipo === 'errore' && (
        <p role="alert" className="text-sm text-projector">
          {stato.messaggio}
        </p>
      )}
    </div>
  )
}
