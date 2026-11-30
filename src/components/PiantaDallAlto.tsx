import type { CSSProperties } from 'react'
import { LARGHEZZA_MODULO, type Pianta, type Posa, type Rettangolo } from '../lib/negozio'

// La cineteca vista dall'alto, come la piantina di un centro commerciale: le
// gondole, gli espositori, la sala cinema in fondo, dove sei e dove guardi.
// Ogni reparto è scritto dove comincia, ed è un pulsante che porta lì: in un
// negozio grande si cerca sulla mappa, non camminando fino in fondo.
// È HTML posizionato, non un disegno: i pulsanti si raggiungono con Tab.

const COLORI = ['#facc15', '#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#a78bfa']

export default function PiantaDallAlto({ pianta, qui, onVai }: { pianta: Pianta; qui: Posa | null; onVai: (sezione: string, reparto: string) => void }) {
  const s = pianta.stanza
  const c = pianta.cinema?.stanza
  // Il riquadro di tutto: la cineteca e, dietro la parete di fondo, la sala.
  const tutto = { x0: Math.min(s.x0, c?.x0 ?? s.x0), x1: Math.max(s.x1, c?.x1 ?? s.x1), z0: Math.min(s.z0, c?.z0 ?? s.z0), z1: s.z1 }
  const largo = tutto.x1 - tutto.x0
  const lungo = tutto.z1 - tutto.z0
  // Dall'alto, con l'ingresso in basso: il fondo (z piccolo) in cima.
  const x = (v: number) => `${((v - tutto.x0) / largo) * 100}%`
  const y = (v: number) => `${((v - tutto.z0) / lungo) * 100}%`
  const riquadro = (r: Rettangolo): CSSProperties => ({ position: 'absolute', left: x(r.x0), top: y(r.z0), width: `${((r.x1 - r.x0) / largo) * 100}%`, height: `${((r.z1 - r.z0) / lungo) * 100}%` })
  const sezioni = [...new Set(pianta.corsie.map((k) => k.sezione))]
  const colore = (sezione: string) => COLORI[sezioni.indexOf(sezione) % COLORI.length]
  const espositori = [
    [pianta.continua, 'Continua a guardare'],
    [pianta.espositore, 'Consigliati'],
    [pianta.novita, 'Ultimi arrivi'],
  ] as const

  return (
    <div className="space-y-3">
      <div
        className="relative mx-auto overflow-hidden rounded-lg border-2 border-theatre-700 bg-theatre-950 text-zinc-100"
        style={{ aspectRatio: `${largo} / ${lungo}`, width: `min(100%, calc(65vh * ${largo / lungo}))` }}
      >
        <div aria-hidden="true" className="border-2 border-theatre-600 bg-theatre-900" style={riquadro(s)} />
        {c && (
          <div aria-hidden="true" className="flex items-start justify-center border-2 border-red-900 bg-red-950/60 pt-1 text-[10px] uppercase tracking-widest text-red-200" style={riquadro(c)}>
            Sala cinema
          </div>
        )}
        {pianta.gondole.map((g, i) => (
          <div key={i} aria-hidden="true" className="rounded-sm bg-theatre-700" style={riquadro(g)} />
        ))}
        {espositori.map(([e, nome]) =>
          e ? (
            <div
              key={nome}
              aria-hidden="true"
              title={nome}
              className="rounded-sm bg-yellow-200/70"
              style={riquadro({ x0: e.x - LARGHEZZA_MODULO / 2, x1: e.x + LARGHEZZA_MODULO / 2, z0: e.z - 30, z1: e.z + 30 })}
            />
          ) : null,
        )}
        {/* I reparti, accanto alla faccia della gondola dove cominciano, dalla
            parte della corsia. Più reparti in un modulo: uno sotto l'altro. */}
        {pianta.moduli.flatMap((m) => {
          const primi = m.blocchi.filter((b) => b.primo)
          return primi.map((b, i) => (
            <button
              key={`${m.chiave}-${b.reparto}`}
              type="button"
              aria-label={`Vai a ${m.sezione} › ${b.reparto}`}
              onClick={() => onVai(m.sezione, b.reparto)}
              className="absolute max-w-[22%] truncate rounded px-1 text-[10px] leading-4 text-theatre-950 outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white sm:text-xs"
              style={{
                left: x(m.x),
                top: y(m.z - LARGHEZZA_MODULO / 2 + (LARGHEZZA_MODULO * (i + 0.5)) / primi.length),
                transform: `translate(${m.verso === 1 ? '2px' : 'calc(-100% - 2px)'}, -50%)`,
                background: colore(m.sezione),
              }}
            >
              {b.reparto}
            </button>
          ))
        })}
        {qui && (
          <div
            role="img"
            aria-label="Sei qui"
            className="absolute text-lg leading-none text-red-500 drop-shadow"
            style={{ left: x(qui.x), top: y(qui.z), transform: `translate(-50%, -50%) rotate(${qui.direzione}rad)` }}
          >
            ▲
          </div>
        )}
        <div aria-hidden="true" className="absolute bottom-0 -translate-x-1/2 rounded-t bg-projector px-2 text-[10px] font-medium text-theatre-950" style={{ left: x(pianta.corsie[0]?.x ?? (s.x0 + s.x1) / 2) }}>
          Ingresso
        </div>
      </div>
      {/* La legenda: di che corsia è ogni colore. */}
      <ul className="flex flex-wrap justify-center gap-3 text-xs text-zinc-300">
        {sezioni.map((z) => (
          <li key={z} className="flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ background: colore(z) }} />
            {z}
          </li>
        ))}
        <li className="flex items-center gap-1">
          <span aria-hidden="true" className="text-red-500">▲</span> Tu, e dove guardi
        </li>
      </ul>
    </div>
  )
}
