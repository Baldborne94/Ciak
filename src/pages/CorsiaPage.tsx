import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { supporti, type Supporto } from '../lib/corsia/formati'
import { avvia } from '../lib/corsia/motore'
import { titoli } from '../lib/corsia/scena'
import { logFailure } from '../lib/logFailure'

import type { FilmCorsia } from '../lib/corsia/catalogo'
export default function CorsiaPage({
  campione = false,
  film,
  avviaFilm,
  inMano,
  posa,
  extra,
}: {
  inMano?: (aperta: boolean) => void
  campione?: boolean
  film?: FilmCorsia[]
  avviaFilm?: (f: FilmCorsia, posa: number[], prova: boolean) => void
  posa?: number[]
  extra?: React.ReactNode
} = {}) {
  const [supporto, imposta] = useState<Supporto>('VHS')
  const [suono, abilita] = useState(true)
  const [prova, diagnostica] = useState(false)
  const [play, proietta] = useState(false)
  function guarda(i: number) {
    if (film?.[i]) avviaFilm?.(film[i], motore.current?.posizione() ?? [], prova)
  }
  const nomi = film?.map((f) => f.titolo) ?? titoli
  const tela = useRef<HTMLCanvasElement>(null)
  const motore = useRef<ReturnType<typeof avvia> | null>(null)
  const [stato, setStato] = useState('caricamento')
  const [scelta, scegli] = useState<number | null>(null)
  const posizione = useRef(posa)
  const [tentativo, riprova] = useState(0)
  useEffect(() => {
    try {
      setStato('caricamento')
      motore.current = avvia(
        tela.current!,
        () => setStato('pronta'),
        (i, s) => {
          imposta(s)
          diagnostica(false)
          inMano?.(true)
          scegli(i)
        },
        () => {
          scegli(null)
          proietta(false)
          inMano?.(false)
          setStato('errore')
        },
        film,
        posizione.current,
        campione,
      )
    } catch (e) {
      logFailure('Avvio della corsia WebGL')(e)
      setStato('errore')
    }
    return () => {
      posizione.current = motore.current?.posizione() ?? posizione.current
      motore.current?.chiudi()
      motore.current = null
    }
  }, [tentativo, film, inMano, campione])
  return createPortal(
    <div className="fixed inset-0 z-[100] select-none bg-black text-white">
      <canvas
        key={tentativo}
        ref={tela}
        aria-label="Corsia del videonoleggio"
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />
      <div
        hidden={scelta !== null}
        style={scelta !== null ? { display: 'none' } : undefined}
        className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/90 to-transparent p-4 pb-10 pointer-events-none"
      >
        <h1 className="font-display text-xl tracking-wider text-projector sm:text-3xl">
          CIAK VIDEO{' '}
          <span className="text-sm text-white"> / {campione ? 'EDIZIONI' : film ? '1997' : 'DEMO 1997'}</span>
        </h1>
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 text-sm bg-black/70 rounded-lg px-2">
          {campione && !film && stato === 'pronta' && (
            <select
              aria-label="Scegli un titolo"
              className="bg-black"
              value=""
              onChange={(e) => motore.current?.prendi(Number(e.target.value))}
            >
              <option value="">Demo</option>
              {titoli.slice(0, 8).map((t, i) => (
                <option key={t} value={i}>
                  {t} · {supporti[i % 3]}
                </option>
              ))}
            </select>
          )}
          {film && stato === 'pronta' && (
            <select
              aria-label={campione ? 'Scegli un titolo' : 'Scegli un film'}
              className="max-w-[35vw] bg-black p-1"
              value=""
              onChange={(e) => {
                if (e.target.value) motore.current?.prendi(Number(e.target.value))
              }}
            >
              <option value="">
                {campione ? 'Titoli' : 'Film'} ({film.length})
              </option>
              {film.map((f, i) => (
                <option key={f.id} value={i}>
                  {f.titolo} · {f.supporto && f.supporto + ' · '}
                  {f.file}
                </option>
              ))}
            </select>
          )}
          {extra}
        </div>
        <Link
          to="/streaming/cineteca"
          className="pointer-events-auto rounded-full border border-white/40 bg-black/70 px-4 py-2 text-sm"
        >
          ← Cineteca classica
        </Link>
      </div>
      {scelta !== null ? null : stato === 'pronta' && campione ? (
        <p className="absolute bottom-3 inset-x-0 text-center text-sm pointer-events-none">
          Tocca una custodia · Formato modificabile
        </p>
      ) : stato === 'pronta' ? (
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
          aria-label={nomi[scelta]}
          className="m-auto h-full max-h-none w-full max-w-none bg-transparent p-0 text-white backdrop:bg-transparent"
          onClose={() => {
            inMano?.(false)
            scegli(null)
            proietta(false)
            motore.current?.riprendi()
          }}
        >
          <h2
            className={
              campione && play
                ? 'sr-only'
                : 'absolute top-4 inset-x-0 text-center font-display text-2xl tracking-wider text-projector'
            }
          >
            {nomi[scelta]} · {play ? (film ? 'In sala' : 'Proiezione demo') : supporto}
          </h2>
          <div className="absolute bottom-0 inset-x-0 flex flex-wrap items-center justify-center gap-3 bg-gradient-to-t from-black/90 to-transparent p-4 pt-8">
            {!play && (
              <>
                {campione && (
                  <label>
                    Formato{' '}
                    <select
                      className="bg-black"
                      value={supporto}
                      onChange={(e) => {
                        const s = e.target.value as Supporto
                        imposta(s)
                        motore.current?.cambia(s)
                      }}
                    >
                      {supporti.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="flex items-center gap-2 text-sm">
                  Ruota
                  <input
                    key={supporto}
                    aria-label="Ruota la custodia"
                    className="accent-projector"
                    type="range"
                    min="-180"
                    max="180"
                    defaultValue="-20"
                    onChange={(e) => motore.current?.gira((Number(e.target.value) * Math.PI) / 180)}
                  />
                </label>
                <button
                  className="btn-primary"
                  onClick={() => {
                    proietta(true)
                    motore.current?.play(film ? () => guarda(scelta) : undefined, suono)
                  }}
                >
                  Inserisci {supporto}
                </button>
              </>
            )}
            {!play && (
              <label className="text-sm">
                <input type="checkbox" checked={suono} onChange={(e) => abilita(e.target.checked)} /> Suoni
              </label>
            )}
            {film && !play && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={prova} onChange={(e) => diagnostica(e.target.checked)} />
                Prova dall’inizio senza salvare i progressi
              </label>
            )}
            {film && (
              <button className="btn-ghost" onClick={() => guarda(scelta)}>
                {prova ? 'Prova subito' : 'Guarda subito'}
              </button>
            )}
            <form method="dialog">
              <button className="btn-ghost">{play ? 'Torna alla corsia' : 'Rimetti sullo scaffale'}</button>
            </form>
          </div>
        </dialog>
      )}
    </div>,
    document.body,
  )
}
