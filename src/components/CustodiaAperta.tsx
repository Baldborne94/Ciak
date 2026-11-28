import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import { posterUrl } from '../lib/tmdb'
import { etichettaDisco, type Custodia } from '../lib/negozio'

// La custodia presa dallo scaffale: la si apre, dentro c'è il disco, e
// cliccando il disco parte il film. Il disco gira un attimo prima di partire,
// come nel lettore; chi ha chiesto meno animazioni parte subito.

const L = 180
const A = 256
const ATTESA_DISCO = 650

function menoMovimento(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function CustodiaAperta({
  custodia: c,
  generi,
  onChiudi,
  onGuarda,
}: {
  custodia: Custodia
  // I nomi dei generi, già tradotti.
  generi: string[]
  onChiudi: () => void
  onGuarda: (c: Custodia) => void
}) {
  const [aperta, setAperta] = useState(false)
  const [parte, setParte] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])
  const disco = useRef<HTMLButtonElement>(null)
  // Aperta la custodia, il focus passa al disco: Invio di nuovo, e parte.
  useEffect(() => {
    if (aperta) disco.current?.focus()
  }, [aperta])

  const url = posterUrl(c.poster, 'w342')
  const copertina = url ? (
    <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
  ) : (
    <span className="flex h-full w-full items-center justify-center bg-gradient-to-b from-theatre-700 to-curtain-dark p-4 text-center font-display text-2xl text-zinc-100">
      {c.titolo}
    </span>
  )

  function avvia() {
    if (parte) return
    setParte(true)
    if (menoMovimento()) onGuarda(c)
    else timer.current = window.setTimeout(() => onGuarda(c), ATTESA_DISCO)
  }

  const stato = c.disco.stato === 'visto' ? '✓ Visto' : c.disco.stato === 'riprendi' ? 'Lasciato a metà' : null

  return (
    <Modal title={c.titolo} onClose={onChiudi} largo>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="shrink-0" style={{ width: 2 * L, height: A + 16, perspective: 1200 }}>
          <div
            className="relative transition-transform duration-700 ease-out motion-reduce:transition-none"
            style={{ width: L, height: A, transformStyle: 'preserve-3d', transform: `translateX(${aperta ? L : L / 2}px)` }}
          >
            {/* Dentro: la vaschetta col disco. */}
            <div className="absolute inset-0 flex items-center justify-center rounded-r-md border border-zinc-700 bg-gradient-to-br from-zinc-900 to-black shadow-2xl">
              <button
                ref={disco}
                type="button"
                aria-label={etichettaDisco(c)}
                title="Metti il disco nel lettore"
                disabled={!aperta}
                onClick={avvia}
                className={`relative h-[160px] w-[160px] rounded-full outline-none ring-projector ring-offset-2 ring-offset-black transition duration-500 focus-visible:ring-4 motion-reduce:transition-none ${
                  parte ? 'animate-spin -translate-y-6 scale-110' : 'hover:scale-105'
                }`}
                style={{
                  background: `conic-gradient(from 30deg, #d4d4d8, #a5b4fc, #f9a8d4, #fde68a, #a7f3d0, #d4d4d8)`,
                  boxShadow: '0 6px 18px rgba(0,0,0,0.7)',
                  animationDuration: '0.6s',
                }}
              >
                {/* La serigrafia del disco: la locandina, col buco in mezzo. */}
                <span className="absolute inset-[6px] overflow-hidden rounded-full opacity-90">{copertina}</span>
                <span className="absolute inset-[6px] rounded-full bg-[radial-gradient(circle,transparent_30%,rgba(0,0,0,0.25)_31%,transparent_60%)]" />
                <span className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-zinc-300/80 bg-zinc-900" />
                {c.disco.episodio && (
                  <span className="absolute inset-x-0 bottom-5 text-center text-xs font-bold text-white drop-shadow-[0_1px_2px_black]">{c.disco.episodio}</span>
                )}
              </button>
            </div>
            {/* Il coperchio: davanti la copertina, dietro il foglietto. Si apre
                verso chi guarda, sul cardine a sinistra. */}
            <div
              className="absolute inset-0 transition-transform duration-700 ease-in-out motion-reduce:transition-none"
              style={{ transformStyle: 'preserve-3d', transformOrigin: 'left center', transform: `rotateY(${aperta ? -178 : 0}deg)` }}
            >
              <button
                type="button"
                aria-label="Apri la custodia"
                disabled={aperta}
                onClick={() => setAperta(true)}
                className="absolute inset-0 overflow-hidden rounded-r-md border-l-[10px] border-zinc-900 bg-zinc-900 shadow-2xl outline-none ring-projector focus-visible:ring-4"
                style={{ backfaceVisibility: 'hidden' }}
              >
                {copertina}
                {/* La plastica lucida sopra la copertina. */}
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent" />
              </button>
              <div
                aria-hidden="true"
                className="absolute inset-0 flex flex-col justify-between rounded-l-md border border-zinc-700 bg-zinc-100 p-4 text-zinc-900"
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
              >
                <div>
                  <p className="font-display text-xl leading-tight">{c.titolo}</p>
                  {c.anno && <p className="text-sm text-zinc-600">{c.anno.slice(0, 4)}</p>}
                </div>
                <p className="text-[10px] uppercase tracking-widest text-zinc-500">Ciak Video · noleggio</p>
              </div>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2 text-sm">
          <p className="text-zinc-400">
            {[c.tipo === 'serie' ? 'Serie' : 'Film', c.anno?.slice(0, 4), ...generi].filter(Boolean).join(' · ')}
          </p>
          {c.registi.length > 0 && (
            <p className="text-zinc-300">
              {c.tipo === 'serie' ? 'Di' : 'Regia di'} {c.registi.slice(0, 2).join(', ')}
            </p>
          )}
          {c.attori.length > 0 && <p className="text-zinc-400">Con {c.attori.slice(0, 3).join(', ')}</p>}
          {stato && <p className="text-zinc-300">{stato}</p>}
          {c.disco.episodio && <p className="text-zinc-300">Sul disco: {c.disco.episodio}</p>}
          <p role="status" className="text-zinc-500">
            {parte ? 'Il disco entra nel lettore…' : aperta ? 'Clicca il disco per guardarlo.' : 'Clicca la custodia per aprirla.'}
          </p>
          <button type="button" onClick={onChiudi} className="btn-ghost">
            Rimetti sullo scaffale
          </button>
        </div>
      </div>
    </Modal>
  )
}
