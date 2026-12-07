import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import LogoTitolo from './LogoTitolo'
import { backdropUrl } from '../lib/tmdb'
import { useRetroDi } from '../lib/useRetroCustodia'
import { chiaveScena } from '../lib/sceneTitoli'
import { durataInParole, rigaScena, type PrimoPiano } from '../lib/vetrina'
import type { Custodia } from '../lib/negozio'

// In cima alla videoteca, come sulla prima pagina di una piattaforma: pochi
// titoli in primo piano, uno alla volta, a tutta larghezza: la scena, il
// logo, due righe di trama e «▶». Cambia da solo ogni qualche secondo, ma si
// ferma quando ci si sta sopra (col mouse o con la tastiera), e non parte
// affatto per chi ha chiesto meno animazioni: lì si cambia coi pallini.

export const PAUSA_MS = 9000

function menoAnimazioni(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function CaroselloVetrina({
  voci,
  nomiGeneri,
  onGuarda,
  onTogli,
}: {
  voci: PrimoPiano[]
  nomiGeneri: Map<number, string>
  onGuarda: (c: Custodia) => void
  // Solo per ciò che è in corso: toglierlo da «Continua a guardare».
  onTogli: (c: Custodia) => void
}) {
  // Si ricorda il titolo, non il posto: se l'elenco cambia (un titolo tolto, i
  // consigli che arrivano coi gusti) si resta su ciò che si stava guardando.
  const [scelto, setScelto] = useState<string | null>(null)
  const [fermo, setFermo] = useState(false)
  const trovato = voci.findIndex((v) => v.custodia.id === scelto)
  const indice = trovato >= 0 ? trovato : 0
  const gira = voci.length > 1 && !fermo && !menoAnimazioni()
  const vai = (i: number) => setScelto(voci[(i + voci.length) % voci.length]?.custodia.id ?? null)

  useEffect(() => {
    if (!gira) return
    const t = window.setTimeout(() => setScelto(voci[(indice + 1) % voci.length].custodia.id), PAUSA_MS)
    return () => window.clearTimeout(t)
  }, [gira, indice, voci])

  // Col dito: uno strisciata di lato cambia titolo.
  const tocco = useRef<number | null>(null)

  if (voci.length === 0) return null
  return (
    <section
      aria-label="In primo piano"
      aria-roledescription="carosello"
      className="relative h-[26rem] overflow-hidden rounded-2xl border border-theatre-800 bg-theatre-900 sm:h-[30rem] xl:h-[34rem]"
      onMouseEnter={() => setFermo(true)}
      onMouseLeave={() => setFermo(false)}
      onFocus={() => setFermo(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFermo(false)
      }}
      onTouchStart={(e) => (tocco.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const da = tocco.current
        const a = e.changedTouches[0]?.clientX
        tocco.current = null
        if (da === null || a === undefined || Math.abs(a - da) < 50 || voci.length < 2) return
        vai(indice + (a < da ? 1 : -1))
      }}
    >
      {voci.map((v, i) => (
        <Diapositiva key={v.custodia.id} voce={v} attiva={i === indice} nomiGeneri={nomiGeneri} onGuarda={onGuarda} onTogli={onTogli} />
      ))}
      {voci.length > 1 && (
        <div role="group" aria-label="Titoli in primo piano" className="absolute bottom-4 right-4 z-20 flex items-center gap-2 sm:bottom-6 sm:right-6">
          {voci.map((v, i) => (
            <button
              key={v.custodia.id}
              type="button"
              aria-label={`In primo piano: ${v.custodia.titolo} (${i + 1} di ${voci.length})`}
              aria-current={i === indice ? 'true' : undefined}
              onClick={() => vai(i)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') vai(indice + 1)
                if (e.key === 'ArrowLeft') vai(indice - 1)
              }}
              className={`relative h-2.5 overflow-hidden rounded-full outline-none ring-projector transition-all focus-visible:ring-2 ${i === indice ? 'w-10 bg-white/35' : 'w-2.5 bg-white/60 hover:bg-white'}`}
            >
              {i === indice && (
                // Il pallino del titolo mostrato si riempie nel tempo che manca al prossimo.
                <span
                  key={gira ? 'gira' : 'fermo'}
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 rounded-full bg-white ${gira ? 'carosello-avanza' : 'w-full'}`}
                  style={gira ? { animationDuration: `${PAUSA_MS}ms` } : undefined}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

// Un titolo del carosello. Lo sfondo c'è per tutti (così cambiando non si
// aspetta l'immagine), il contenuto solo per quello mostrato: i pulsanti di
// un titolo nascosto non si devono raggiungere né trovare.
function Diapositiva({
  voce: { custodia: c, motivo },
  attiva,
  nomiGeneri,
  onGuarda,
  onTogli,
}: {
  voce: PrimoPiano
  attiva: boolean
  nomiGeneri: Map<number, string>
  onGuarda: (c: Custodia) => void
  onTogli: (c: Custodia) => void
}) {
  // Di una saga, la scena del film che propone: lei un'immagine sua non ce l'ha.
  const chiave = chiaveScena(c)
  const stato = useRetroDi(chiave, true)
  const retro = stato.stato === 'pronto' ? stato.retro : null
  const sfondo = retro?.immagine ? backdropUrl(retro.immagine, 'w1280') : null
  const saga = c.tipo === 'cofanetto' && !c.parti
  const inCorso = motivo === 'Continua a guardare'
  const verbo = c.disco.stato === 'riprendi' ? 'Riprendi' : inCorso ? 'Continua' : 'Guarda'
  const scheda = chiave && !saga ? `/title/${chiave.replace('-', '/')}` : null
  const genere = c.generi.map((g) => nomiGeneri.get(g)).find(Boolean)
  return (
    <div aria-hidden={attiva ? undefined : true} className={`absolute inset-0 transition-opacity duration-700 ${attiva ? 'z-10 opacity-100' : 'pointer-events-none opacity-0'}`}>
      {sfondo && <img src={sfondo} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover object-top" />}
      <div className="absolute inset-0 bg-gradient-to-r from-theatre-950 via-theatre-950/70 to-transparent" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-t from-theatre-950 via-transparent to-transparent" aria-hidden="true" />
      {attiva && (
        <div className="carosello-entra relative flex h-full max-w-2xl flex-col justify-end gap-3 p-6 pb-12 sm:p-10 sm:pb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-projector">{motivo}</p>
          <h2 className="font-display text-4xl leading-none tracking-wide text-zinc-50 sm:text-6xl">
            <LogoTitolo titolo={c.titolo} logo={saga ? null : retro?.logo} className="max-h-24 max-w-[min(26rem,85%)] sm:max-h-36">
              {c.titolo}
            </LogoTitolo>
          </h2>
          <p className="text-sm font-medium text-zinc-200">{rigaScena(c, saga ? null : retro?.voto, [saga ? null : durataInParole(retro?.durata), genere])}</p>
          {retro?.slogan && <p className="text-sm italic text-zinc-300">{retro.slogan}</p>}
          {retro?.trama && <p className="line-clamp-2 max-w-xl text-sm leading-relaxed text-zinc-300 sm:line-clamp-3 sm:text-base">{retro.trama}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary px-6 py-3 text-base font-semibold" onClick={() => onGuarda(c)}>
              ▶ {verbo}
              {c.disco.episodio ? ` ${c.disco.episodio}` : saga ? ` «${c.disco.titolo}»` : ''}
            </button>
            {scheda && (
              <Link to={scheda} className="btn border border-white/20 bg-white/10 px-5 py-3 text-base text-zinc-50 backdrop-blur hover:bg-white/20">
                ⓘ Dettagli
              </Link>
            )}
            {inCorso && (
              <button type="button" onClick={() => onTogli(c)} className="text-sm text-zinc-300 underline-offset-4 hover:text-zinc-50 hover:underline">
                ✕ Togli da Continua a guardare
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
