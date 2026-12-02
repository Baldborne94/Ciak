import { useState, type CSSProperties } from 'react'
import { LARGHEZZA_MODULO, type Pianta, type Posa, type Rettangolo } from '../lib/negozio'

// La cineteca vista dall'alto, come la piantina di un centro commerciale: le
// gondole, gli espositori, la sala cinema in fondo, dove sei e dove guardi.
// Sulla mappa ogni modulo di scaffale ha un numero; accanto, l'indice dei
// reparti per corsia, coi numeri dei moduli dove stanno. Prima i nomi dei
// reparti erano scritti sulla mappa: con una videoteca vera erano decine di
// etichette su pochi centimetri, una sopra l'altra, e non se ne leggeva una.
// Passando su un reparto dell'indice i suoi moduli si accendono; un reparto
// (o un numero) toccato porta lì. È HTML posizionato, non un disegno: i
// pulsanti si raggiungono con Tab.

const COLORI = ['#facc15', '#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#a78bfa']

// «2», «2–4», «2, 5»: i moduli di un reparto, di fila quando sono di fila.
function numeriModuli(numeri: number[]): string {
  const tratti: string[] = []
  for (let i = 0; i < numeri.length; ) {
    let j = i
    while (j + 1 < numeri.length && numeri[j + 1] === numeri[j] + 1) j++
    tratti.push(j > i ? `${numeri[i]}–${numeri[j]}` : String(numeri[i]))
    i = j + 1
  }
  return tratti.join(', ')
}

export default function PiantaDallAlto({ pianta, qui, onVai }: { pianta: Pianta; qui: Posa | null; onVai: (sezione: string, reparto: string) => void }) {
  const [acceso, setAcceso] = useState<string | null>(null)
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
  const sezioni = [...new Set([...pianta.corsie.map((k) => k.sezione), ...pianta.moduli.map((m) => m.sezione)])]
  const colore = (sezione: string) => COLORI[sezioni.indexOf(sezione) % COLORI.length]
  const espositori = [
    [pianta.continua, 'Continua a guardare'],
    [pianta.espositore, 'Consigliati'],
    [pianta.novita, 'Ultimi arrivi'],
  ] as const

  // I moduli numerati nell'ordine in cui si incontrano, e i reparti di ogni
  // corsia coi numeri dei moduli dove stanno.
  const moduli = pianta.moduli.map((m, i) => ({ ...m, numero: i + 1, reparti: [...new Set(m.blocchi.map((b) => b.reparto))] }))
  const indice = sezioni.map((sezione) => {
    const reparti = new Map<string, number[]>()
    for (const m of moduli) if (m.sezione === sezione) for (const r of m.reparti) reparti.set(r, [...(reparti.get(r) ?? []), m.numero])
    return { sezione, reparti: [...reparti].map(([nome, numeri]) => ({ nome, numeri })) }
  })
  const chiaveDi = (sezione: string, reparto: string) => `${sezione} › ${reparto}`
  const accesi = new Set(acceso ? moduli.filter((m) => m.reparti.some((r) => chiaveDi(m.sezione, r) === acceso)).map((m) => m.numero) : [])

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="space-y-2">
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
          {/* La faccia di ogni modulo, del colore della sua corsia: si vede dove
              finisce una corsia e comincia l'altra anche senza leggere niente. */}
          {moduli.map((m) => (
            <div
              key={`faccia-${m.chiave}`}
              aria-hidden="true"
              className="absolute rounded-sm transition-opacity"
              style={{
                left: x(m.x),
                top: y(m.z - LARGHEZZA_MODULO / 2 + 4),
                height: `${((LARGHEZZA_MODULO - 8) / lungo) * 100}%`,
                width: 4,
                transform: m.verso === 1 ? 'translateX(-4px)' : undefined,
                background: colore(m.sezione),
                opacity: acceso && !accesi.has(m.numero) ? 0.25 : 1,
              }}
            />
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
          {/* Il numero del modulo, dalla parte della corsia. Un modulo vuoto
              (il resto di un lato, vedi riempiModuli) non porta da nessuna parte. */}
          {moduli.filter((m) => m.reparti.length > 0).map((m) => (
            <button
              key={m.chiave}
              type="button"
              aria-label={`Modulo ${m.numero}: ${m.sezione}, ${m.reparti.join(', ')}`}
              title={`${m.sezione}: ${m.reparti.join(', ')}`}
              onClick={() => onVai(m.sezione, m.reparti[0])}
              onMouseEnter={() => setAcceso(chiaveDi(m.sezione, m.reparti[0]))}
              onMouseLeave={() => setAcceso(null)}
              className={`absolute flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-bold leading-none text-theatre-950 outline-none transition focus-visible:ring-2 focus-visible:ring-white sm:h-5 sm:min-w-5 sm:text-[10px] ${
                accesi.has(m.numero) ? 'z-10 scale-125 ring-2 ring-white' : acceso ? 'opacity-40' : ''
              }`}
              style={{
                left: x(m.x),
                top: y(m.z),
                transform: `translate(${m.verso === 1 ? '3px' : 'calc(-100% - 3px)'}, -50%)`,
                background: colore(m.sezione),
              }}
            >
              {m.numero}
            </button>
          ))}
          {qui && (
            <div
              role="img"
              aria-label="Sei qui"
              className="absolute z-20 text-lg leading-none text-red-500 drop-shadow"
              style={{ left: x(qui.x), top: y(qui.z), transform: `translate(-50%, -50%) rotate(${qui.direzione}rad)` }}
            >
              ▲
            </div>
          )}
          <div aria-hidden="true" className="absolute bottom-0 -translate-x-1/2 rounded-t bg-projector px-2 text-[10px] font-medium text-theatre-950" style={{ left: x(pianta.corsie[0]?.x ?? (s.x0 + s.x1) / 2) }}>
            Ingresso
          </div>
        </div>
        <ul aria-label="Legenda" className="flex flex-wrap justify-center gap-3 text-xs text-zinc-400">
          <li className="flex items-center gap-1">
            <span aria-hidden="true" className="text-red-500">▲</span> Tu, e dove guardi
          </li>
          {espositori.some(([e]) => e) && (
            <li className="flex items-center gap-1">
              <span aria-hidden="true" className="inline-block h-2 w-4 rounded-sm bg-yellow-200/70" /> Espositori all’ingresso
            </li>
          )}
        </ul>
      </div>

      {/* L'indice: i reparti di ogni corsia, coi moduli dove stanno. */}
      <nav aria-label="Reparti" className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
        {indice.map(({ sezione, reparti }) => (
          <section key={sezione} aria-label={sezione}>
            <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
              <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ background: colore(sezione) }} />
              {sezione}
            </h3>
            <ul className="space-y-0.5">
              {reparti.map((r) => (
                <li key={r.nome}>
                  <button
                    type="button"
                    aria-label={`Vai a ${sezione} › ${r.nome}`}
                    onClick={() => onVai(sezione, r.nome)}
                    onMouseEnter={() => setAcceso(chiaveDi(sezione, r.nome))}
                    onMouseLeave={() => setAcceso(null)}
                    onFocus={() => setAcceso(chiaveDi(sezione, r.nome))}
                    onBlur={() => setAcceso(null)}
                    className={`flex w-full items-baseline justify-between gap-2 rounded px-2 py-1 text-left text-sm transition ${
                      acceso === chiaveDi(sezione, r.nome) ? 'bg-theatre-800 text-zinc-50' : 'text-zinc-300 hover:bg-theatre-800/60'
                    }`}
                  >
                    <span className="min-w-0 truncate">{r.nome}</span>
                    <span className="shrink-0 tabular-nums text-xs text-zinc-500">{numeriModuli(r.numeri)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  )
}
