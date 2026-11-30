import { COLORE_TONO, type Tono } from '../lib/saluteVideoteca'

// Il colpo d'occhio della salute della videoteca: un riquadro per controllo,
// col numero di ciò che ha trovato (o «✓»), che porta alla sua sezione. Senza,
// per sapere se andava tutto bene si scorrevano sette sezioni.

export interface VoceRiepilogo {
  id: string
  icona: string
  titolo: string
  quanti: number
  tono: Tono
  // Il controllo non ha finito: niente «✓» prima del tempo.
  inAttesa?: boolean
  // Un dato in più sotto il numero («6 GB»).
  nota?: string | null
}

export default function RiepilogoSalute({ voci }: { voci: VoceRiepilogo[] }) {
  return (
    <nav aria-label="Riepilogo della salute">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {voci.map((v) => (
          <li key={v.id}>
            <a
              href={`#${v.id}`}
              // Si scorre alla sezione senza cambiare indirizzo: a ogni cambio
              // l’app torna in cima alla pagina (ScrollManager), e l’àncora sola non bastava.
              onClick={(e) => {
                e.preventDefault()
                const piano = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
                document.getElementById(v.id)?.scrollIntoView({ behavior: piano ? 'auto' : 'smooth', block: 'start' })
              }}
              aria-label={`${v.titolo}: ${v.inAttesa ? 'controllo in corso' : v.quanti === 0 ? 'tutto a posto' : v.quanti}`}
              className={`flex h-full flex-col gap-1 rounded-xl border p-3 transition hover:border-projector/60 ${
                v.quanti > 0 && v.tono === 'grave' ? 'border-red-500/50 bg-red-950/30' : 'border-theatre-800 bg-theatre-900/60'
              }`}
            >
              <span className="flex items-center justify-between">
                <span aria-hidden="true" className="text-lg">
                  {v.icona}
                </span>
                {v.inAttesa ? (
                  <span className="text-xs text-zinc-500">…</span>
                ) : v.quanti === 0 ? (
                  <span className="text-sm text-emerald-300">✓</span>
                ) : (
                  <span className={`rounded-full px-2 text-sm font-medium ${COLORE_TONO[v.tono]}`}>{v.quanti}</span>
                )}
              </span>
              <span className="text-xs leading-tight text-zinc-300">{v.titolo}</span>
              {v.nota && <span className="text-xs text-zinc-500">{v.nota}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
