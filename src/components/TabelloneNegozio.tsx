import type { Pianta } from '../lib/negozio'
import { NITIDEZZA, piano, u } from './salaNegozio'
import { arredo3D } from '../lib/moduliInVista'

// La pianta del negozio, appesa appena entrati: corsia per corsia, cosa c'è
// dentro. Ogni voce è un pulsante che porta davanti al suo reparto, come
// «Vai al reparto» in alto, ma dove lo si cerca in un negozio vero: sulla
// parete. Un pulsante vero anche qui, perché il mirino lo trovi (data-custodia)
// e i test lo cerchino per nome.

const ALTO = 380
const ALTEZZA = 265

export default function TabelloneNegozio({ pianta, onVai }: { pianta: Pianta; onVai: (sezione: string, reparto: string) => void }) {
  const t = pianta.tabellone
  if (!t || pianta.corsie.length === 0) return null
  const larghezza = t.larghezza
  // Il corpo del testo si adatta a quanto c'è da scrivere: con dieci generi
  // si legge da lontano, con sessanta registi si legge da vicino, ma ci sta.
  const caratteri = pianta.corsie.reduce((n, c) => n + 14 + c.reparti.reduce((m, r) => m + r.length + 3, 0), 0)
  const corpo = Math.max(8, Math.min(20, Math.sqrt((0.55 * larghezza * (ALTO - 60)) / (0.85 * caratteri))))
  const posto = piano(t.x + 3, ALTEZZA, t.z, u(larghezza), u(ALTO), { y: 90 })
  return (
    <section
      aria-label="Pianta della cineteca"
      {...arredo3D(t.x, t.z, larghezza / 2)}
      className="flex flex-col overflow-hidden rounded-md border-projector bg-zinc-950/95 text-zinc-100"
      style={{
        ...posto,
        transform: `${posto.transform} scale3d(${1 / NITIDEZZA}, ${1 / NITIDEZZA}, ${1 / NITIDEZZA})`,
        backfaceVisibility: 'hidden',
        borderWidth: u(5),
        padding: u(12),
        boxShadow: `0 0 ${u(30)}px rgb(var(--colour-projector) / 0.5)`,
      }}
    >
      <h2 className="shrink-0 text-center font-display text-projector" style={{ fontSize: u(30), lineHeight: 1.1, letterSpacing: '0.08em' }}>
        Dove trovi cosa
      </h2>
      <ol className="mt-2 flex min-h-0 flex-1 flex-col" style={{ gap: u(corpo * 0.5), fontSize: u(corpo), lineHeight: 1.25 }}>
        {pianta.corsie.map((c, i) => (
          <li key={i} className="flex flex-wrap items-baseline" style={{ gap: `${u(corpo * 0.2)}px ${u(corpo * 0.5)}px` }}>
            <span className="font-display text-projector" style={{ letterSpacing: '0.04em' }}>
              Corsia {i + 1} · {c.sezione}
            </span>
            {c.reparti.map((r) => (
              <button
                key={r}
                type="button"
                aria-label={`Vai a ${c.sezione} › ${r}`}
                title={`Vai a ${c.sezione} › ${r}`}
                data-custodia=""
                onClick={() => onVai(c.sezione, r)}
                className="rounded bg-theatre-800 text-zinc-100 outline-none ring-projector hover:bg-theatre-700 focus-visible:ring-4 data-[mirata]:ring-4"
                style={{ padding: `0 ${u(corpo * 0.3)}px` }}
              >
                {r}
              </button>
            ))}
          </li>
        ))}
      </ol>
    </section>
  )
}
