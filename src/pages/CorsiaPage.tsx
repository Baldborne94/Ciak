import type { Passaggio } from '../lib/corsia/percorso'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { supporti, type Supporto } from '../lib/corsia/formati'
import { avvia } from '../lib/corsia/motore'
import { titoli } from '../lib/corsia/scena'
import { logFailure } from '../lib/logFailure'

import { stagione } from '../lib/corsia/cofanetti'
import type { FilmCorsia } from '../lib/corsia/catalogo'
export default function CorsiaPage({
  campione = false,
  film,
  avviaFilm,
  inMano,
  posa,
  extra,
  passaggio,
  progetto,
}: {
  inMano?: (aperta: boolean) => void
  campione?: boolean
  film?: FilmCorsia[]
  avviaFilm?: (f: FilmCorsia, posa: number[], prova: boolean) => void
  posa?: number[]
  passaggio?: Passaggio
  progetto?: Parameters<typeof avvia>[8]
  extra?: React.ReactNode
} = {}) {
  const [supporto, imposta] = useState<Supporto>('VHS')
  const [suono, abilita] = useState(true)
  const [prova, diagnostica] = useState(false)
  const [play, proietta] = useState(false)
  const [banco, alBanco] = useState(false)
  const [corsa, spingi] = useState(0)
  const [posto, siediti] = useState(0)
  const [estratto, estrazione] = useState(false)
  const [disco, seleziona] = useState(0)
  const [ambiente, ascolta] = useState(false)
  const [fps, attiva] = useState(false)
  const [avviso, avverti] = useState(false)
  useEffect(() => {
    function statoMouse() {
      const preso = !!tela.current && document.pointerLockElement === tela.current
      attiva(preso)
      if (preso) avverti(false)
    }
    function negato() {
      avverti(true)
    }
    // Alcuni browser consumano Esc direttamente e notificano solo pointerlockchange.
    function esci(e: KeyboardEvent) {
      if (e.key === 'Escape' && tela.current && document.pointerLockElement === tela.current) {
        document.exitPointerLock()
      }
    }
    document.addEventListener('keydown', esci)
    document.addEventListener('pointerlockchange', statoMouse)
    document.addEventListener('pointerlockerror', negato)
    return () => {
      document.removeEventListener('keydown', esci)
      document.removeEventListener('pointerlockchange', statoMouse)
      document.removeEventListener('pointerlockerror', negato)
    }
  }, [])
  async function entra() {
    try {
      tela.current?.focus({ preventScroll: true })
      await tela.current?.requestPointerLock()
    } catch {
      avverti(true)
    }
  }
  const nomi = film?.map((f) => f.titolo) ?? titoli
  const tela = useRef<HTMLCanvasElement>(null)
  const motore = useRef<ReturnType<typeof avvia> | null>(null)
  const [stato, setStato] = useState('caricamento')
  useEffect(() => {
    if (stato === 'errore' && tela.current && document.pointerLockElement === tela.current) {
      document.exitPointerLock()
    }
  }, [stato])
  const [scelta, scegli] = useState<number | null>(null)
  const custodia = scelta === null ? undefined : film?.[scelta]
  const box = custodia?.cofanetto
  const corrente = box?.dischi[disco] ?? custodia
  function estrai(i: number) {
    const d = box?.dischi[i]
    if (!d) return
    estrazione(false)
    seleziona(i)
    imposta(d.supporto ?? 'VHS')
    motore.current?.cambia(d.supporto ?? 'VHS', d)
  }
  function guarda() {
    if (corrente) avviaFilm?.(corrente, motore.current?.posizione() ?? [], prova)
  }
  const posizione = useRef(posa)
  const [tentativo, riprova] = useState(0)
  useEffect(() => {
    try {
      setStato('caricamento')
      motore.current = avvia(
        tela.current!,
        () => setStato('pronta'),
        (i, s) => {
          estrazione(false)
          alBanco(false)
          spingi(0)
          seleziona(film?.[i].cofanetto?.selezione ?? 0)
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
        passaggio,
        progetto,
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
  }, [tentativo, film, inMano, campione, passaggio, progetto])
  useEffect(() => {
    try {
      motore.current?.ambiente(ambiente && !play && stato === 'pronta')
    } catch (e) {
      logFailure('Suoni della corsia')(e)
      ascolta(false)
    }
  }, [ambiente, play, stato, passaggio, film])
  return createPortal(
    <div className="fixed inset-0 z-[100] select-none bg-black text-white">
      <canvas
        key={tentativo}
        ref={tela}
        tabIndex={-1}
        aria-label="Corsia del videonoleggio"
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />
      <div
        hidden={fps || scelta !== null}
        style={fps || scelta !== null ? { display: 'none' } : undefined}
        className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/90 to-transparent p-4 pb-10 pointer-events-none"
      >
        <h1 className="font-display text-xl tracking-wider text-projector sm:text-3xl">
          CIAK VIDEO{' '}
          <span className="text-sm text-white"> / {progetto ? 'NEGOZIO 1997 · BETA' : campione ? 'EDIZIONI' : film ? '1997' : 'DEMO 1997'}</span>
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
              aria-label="Scegli un titolo"
              className="max-w-[35vw] bg-black p-1"
              value=""
              onChange={(e) => {
                if (e.target.value) motore.current?.prendi(Number(e.target.value))
              }}
            >
              <option value="">Titoli ({film.length})</option>
              {film.map((f, i) => (
                <option key={f.id} value={i}>
                  {f.titolo} ·{' '}
                  {f.cofanetto ? 'Cofanetto ' + f.cofanetto.tipo + ' · ' : f.supporto && f.supporto + ' · '}
                  {f.cofanetto ? f.cofanetto.dischi[f.cofanetto.selezione].titolo + ' · ' + f.file : f.file}
                </option>
              ))}
            </select>
          )}
          {!campione && typeof AudioContext !== 'undefined' && (
            <label>
              <input type="checkbox" checked={ambiente} onChange={(e) => ascolta(e.target.checked)} />{' '}
              Ambiente
            </label>
          )}
          {progetto && stato === 'pronta' && (
            <select
              aria-label="Vai al reparto"
              className="bg-black p-1"
              value=""
              onChange={(e) => motore.current?.reparto(Number(e.target.value))}
            >
              <option value="" disabled>Reparti</option>
              {progetto.zone.map((z, i) => <option key={i} value={i}>{i + 1} · {z.nome}</option>)}
              <option value={progetto.zone.length}>Sala 1</option>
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
      {scelta !== null ? null : fps && stato === 'pronta' ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="size-2 rounded-full border border-black bg-white shadow" />
          <p role="status" className="absolute bottom-5 rounded-full bg-black/70 px-4 py-2 text-sm">
            {passaggio &&
              passaggio.totale > 1 &&
              passaggio.nomi[passaggio.indice] + ' · A / D in atrio per cambiare reparto · '}
            WASD · Mouse per guardare · E o clic per prendere · Home per tornare all’ingresso · Esc per uscire
          </p>
        </div>
      ) : stato === 'pronta' && campione ? (
        <p className="absolute bottom-3 inset-x-0 text-center text-sm pointer-events-none">
          Tocca una custodia · Formato modificabile
        </p>
      ) : stato === 'pronta' ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-black/85 to-transparent p-4 pt-12">
          <div className="text-xs sm:text-sm">
            {passaggio && passaggio.totale > 1 && (
              <p className="text-projector">Indietreggia fino alla vetrina · A / D per cambiare reparto</p>
            )}
            <button
              className="pointer-events-auto mb-2 rounded-full border border-projector bg-black/70 px-3 py-1 text-projector"
              onClick={entra}
            >
              Prima persona
            </button>
            {avviso && <p role="status">Mouse libero non disponibile. Trascina per girarti.</p>}
            <p>Trascina per guardarti intorno · Tocca una custodia</p>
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
              play
                ? 'sr-only'
                : 'absolute top-4 inset-x-0 text-center font-display text-2xl tracking-wider text-projector'
            }
          >
            {box && 'Cofanetto · '}
            {nomi[scelta]} · {play ? (film ? 'In sala' : 'Proiezione demo') : supporto}
          </h2>
          {!play && box && corrente && (
            <div className="absolute inset-x-2 top-14 mx-auto flex max-w-xl flex-wrap justify-center gap-2 rounded-lg border border-white/20 bg-black/85 p-2 text-sm shadow-lg sm:inset-x-auto sm:left-4 sm:top-1/3 sm:w-[24vw] sm:justify-start sm:p-4">
              <p className="w-full font-display tracking-widest text-projector">
                {box.tipo.toUpperCase()} / {box.dischi.length} SUPPORTI
              </p>
              {box.tipo === 'Serie' && (
                <select
                  className="w-full rounded bg-zinc-800 p-2"
                  aria-label="Stagione"
                  value={stagione(corrente)}
                  onChange={(e) => estrai(box.dischi.findIndex((d) => stagione(d) === e.target.value))}
                >
                  {[...new Set(box.dischi.map(stagione))].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              <select
                aria-label={box.tipo === 'Serie' ? 'Episodio' : 'Film della saga'}
                className="w-full rounded bg-zinc-800 p-2"
                value={disco}
                onChange={(e) => estrai(Number(e.target.value))}
              >
                {box.dischi.map((d, i) =>
                  box.tipo === 'Serie' && stagione(d) !== stagione(corrente) ? null : (
                    <option key={d.id} value={i}>
                      {d.episodio || d.titolo} · {d.supporto} · {d.file}
                    </option>
                  ),
                )}
              </select>
              {!estratto && (
                <button
                  className="rounded border border-projector px-2 py-1 text-projector"
                  onClick={() => {
                    estrazione(true)
                    motore.current?.estraiVolume()
                  }}
                >
                  Estrai {box.tipo === 'Serie' ? stagione(corrente).toLowerCase() : 'film'}
                </button>
              )}
              <p className="line-clamp-2 break-all text-xs text-white/80">{corrente.file}</p>
            </div>
          )}
          <div className="absolute bottom-0 inset-x-0 flex flex-wrap items-center justify-center gap-3 bg-gradient-to-t from-black/90 to-transparent p-4 pt-8">
            {!play && (
              <>
                <label>
                  Formato{' '}
                  <select
                    className="bg-black"
                    value={supporto}
                    onChange={(e) => {
                      const s = e.target.value as Supporto
                      estrazione(false)
                      imposta(s)
                      motore.current?.cambia(s, corrente)
                    }}
                  >
                    {supporti.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  Ruota
                  <input
                    key={disco + '-' + supporto}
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
                    motore.current?.play(film ? guarda : undefined, suono)
                  }}
                >
                  Inserisci {supporto}
                </button>
                <button
                  className="btn-ghost"
                  onClick={() => {
                    proietta(true)
                    motore.current?.banco(() => alBanco(true))
                  }}
                >
                  Porta al banco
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
            {banco && (
              <>
                <label className="flex items-center gap-2">
                  Inserisci a mano · {supporto}
                  <input
                    aria-label="Inserimento manuale"
                    type="range"
                    min="0"
                    max="100"
                    value={corsa}
                    onChange={(e) => {
                      const n = Number(e.target.value)
                      spingi(n)
                      motore.current?.inserimento(n)
                    }}
                  />
                  {corsa}%
                </label>
                <select
                  aria-label="Posto in sala"
                  className="rounded bg-zinc-900 p-2"
                  value={posto}
                  onChange={(e) => siediti(Number(e.target.value))}
                >
                  <option value="-1">Sinistra</option>
                  <option value="0">Centro</option>
                  <option value="1">Destra</option>
                </select>
                <button
                  className="btn-primary"
                  disabled={corsa !== 100}
                  onClick={() => {
                    alBanco(false)
                    motore.current?.entra(posto, film ? guarda : undefined)
                  }}
                >
                  Entra in sala
                </button>
              </>
            )}
            {film && (
              <button className="btn-ghost" onClick={guarda}>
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
