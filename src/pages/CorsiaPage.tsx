import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { avvia } from '../lib/corsia/motore'
import { righe, titoli } from '../lib/corsia/scena'
import { logFailure } from '../lib/logFailure'

export default function CorsiaPage() {
  const tela = useRef<HTMLCanvasElement>(null)
  const motore = useRef<ReturnType<typeof avvia> | null>(null)
  const [stato, setStato] = useState('caricamento')
  const [scelta, scegli] = useState<number | null>(null)
  const [tentativo, riprova] = useState(0)
  useEffect(() => {
    try {
      motore.current = avvia(
        tela.current!,
        () => setStato('pronta'),
        scegli,
        () => setStato('errore'),
      )
    } catch (e) {
      logFailure('Avvio della corsia WebGL')(e)
      setStato('errore')
    }
    return () => {
      motore.current?.chiudi()
      motore.current = null
    }
  }, [tentativo])
  const r = scelta === null ? 0 : Math.floor(scelta / 6)
  return createPortal(
    <div className="fixed inset-0 z-[100] select-none bg-black text-white">
      <canvas
        key={tentativo}
        ref={tela}
        aria-label="Corsia del videonoleggio"
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/90 to-transparent p-4 pb-10 pointer-events-none">
        <h1 className="font-display text-xl tracking-wider text-projector sm:text-3xl">
          CIAK VIDEO <span className="text-sm text-white"> / DEMO 1997</span>
        </h1>
        <Link
          to="/streaming/cineteca"
          className="pointer-events-auto rounded-full border border-white/40 bg-black/70 px-4 py-2 text-sm"
        >
          ← Cineteca classica
        </Link>
      </div>
      {stato === 'pronta' ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-black/85 to-transparent p-4 pt-12">
          <div className="text-xs sm:text-sm">
            <p>Trascina per guardarti intorno · Tocca una VHS</p>
            <p className="hidden sm:block">WASD per camminare · Frecce per avanzare e girarti</p>
            <button
              className="pointer-events-auto mt-2 text-projector underline"
              onClick={() => motore.current?.inizio()}
            >
              Torna all’ingresso
            </button>
          </div>
          <div className="flex gap-2 pointer-events-auto">
            {[
              ['arrowleft', '↶', 'Gira a sinistra'],
              ['w', '↑', 'Avanti'],
              ['s', '↓', 'Indietro'],
              ['arrowright', '↷', 'Gira a destra'],
            ].map(([t, icona, nome]) => (
              <button
                key={t}
                aria-label={nome}
                className="h-12 w-12 touch-none rounded-full border border-white/40 bg-black/60 text-2xl active:bg-theatre-800"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  motore.current?.premi(t)
                }}
                onLostPointerCapture={() => motore.current?.lascia(t)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') motore.current?.premi(t)
                }}
                onKeyUp={() => motore.current?.lascia(t)}
                onBlur={() => motore.current?.lascia(t)}
              >
                {icona}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div role="status" className="absolute inset-x-0 top-1/2 text-center">
          {stato === 'errore' ? (
            <>
              Corsia non disponibile. Controlla WebGL 2 e la connessione.{' '}
              <button
                className="btn-primary"
                onClick={() => {
                  setStato('caricamento')
                  riprova((v) => v + 1)
                }}
              >
                Riprova
              </button>
            </>
          ) : (
            'Accendo le luci…'
          )}
        </div>
      )}
      {scelta !== null && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal()
          }}
          aria-label={titoli[scelta]}
          className="m-auto rounded-xl bg-theatre-900 p-4 text-center text-white backdrop:bg-black/75"
          onClose={() => {
            scegli(null)
            motore.current?.riprendi()
          }}
        >
          <div
            className="relative mx-auto overflow-hidden rounded border-4 border-zinc-800 shadow-xl"
            style={{ width: 'min(70vw,42dvh)', aspectRatio: '2/3' }}
          >
            <img
              alt={titoli[scelta]}
              className="absolute max-w-none"
              src="/corsia-vhs.png"
              style={{
                width: '600%',
                height: 10000 / (righe[r + 1] - righe[r]) + '%',
                left: -100 * (scelta % 6) + '%',
                top: (-100 * righe[r]) / (righe[r + 1] - righe[r]) + '%',
              }}
            />
          </div>
          <h2 className="mt-2 font-display text-2xl">{titoli[scelta]}</h2>
          <form method="dialog">
            <button className="btn-primary">Rimetti sullo scaffale</button>
          </form>
        </dialog>
      )}
    </div>,
    document.body,
  )
}
