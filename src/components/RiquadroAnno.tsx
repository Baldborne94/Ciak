import type { ReactNode } from 'react'

// Un riquadro dei riepiloghi dell'anno (della videoteca e dell'archivio): cosa
// dice in piccolo, il dato in grande, e il dettaglio sotto.
export default function RiquadroAnno({ titolo, grande, children }: { titolo: string; grande: string; children: ReactNode }) {
  return (
    <section aria-label={titolo} className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-transparent p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-projector/80">{titolo}</p>
      <p className="mt-2 font-display text-3xl tracking-wide first-letter:uppercase text-zinc-50">{grande}</p>
      <p className="mt-1 text-sm text-zinc-400">{children}</p>
    </section>
  )
}
