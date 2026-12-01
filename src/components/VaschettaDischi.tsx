import type { CSSProperties, ReactNode, RefObject } from 'react'
import { posterUrl } from '../lib/tmdb'
import { disposizioneDischi, INCAVO as LARGO_INCAVO } from '../lib/disposizioneDischi'
import { PROPORZIONE } from '../lib/misureCustodia'

// La vaschetta di una custodia aperta, come in un Blu-ray: la plastica
// stampata, un incavo per disco col perno al centro e le tacche per le dita, e
// i dischi serigrafati (la locandina, il titolo, il riflesso) ognuno al suo
// posto, col nome sotto quando sono più d'uno. Prima era una faccia blu piatta
// con un cerchio colorato sopra: non sembrava niente che si tiene in mano.
//
// Si disegna due volte, uguale: `inerte` sulla faccia interna del coperchio
// (così i dischi ci sono già mentre la custodia si apre, invece di comparire a
// coperchio fermo), e coi pulsanti veri nel pannello piatto che le sta sopra
// (su una faccia girata in 3D il browser sbagliava il bersaglio del clic).
//
// Le scritte della vaschetta (titolo sul disco, nome sotto) sono decorazione:
// stanno in `data-scritta` e le scrive il CSS (`content: attr()`), non il DOM.
// Il nome vero è quello del pulsante; scritte due volte, chi cerca «Alien»
// nella custodia ne troverebbe quattro.

export interface PostoDisco {
  chiave: string
  // Il posto nella vaschetta (l'`order` del flex): un film che manca sta fra
  // gli altri, nell'ordine d'uscita.
  ordine: number
  // Sul disco, in alto («Disco 2») e in basso (il titolo, la stagione), e sotto.
  sopra: string
  scritta: string
  sotto: string | null
  poster: string | null // percorso TMDB
  // Un film che nella videoteca non c'è: l'incavo vuoto.
  manca?: boolean
  // Il pulsante: come si chiama, e cosa fa.
  etichetta?: string
  suggerimento?: string
  onClick?: () => void
  scelto?: boolean
  segnato?: boolean
  visto?: boolean
  // Sta entrando nel lettore: si alza e gira.
  parte?: boolean
  daVedere?: boolean
}

const SCRITTA = 'before:content-[attr(data-scritta)]'
const INCAVO: CSSProperties = {
  background: 'repeating-radial-gradient(circle, rgba(255,255,255,0.035) 0 1px, transparent 1px 7px), radial-gradient(circle, #060b1f 0%, #0a1335 62%, #0e1b4a 100%)',
  boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.85), inset 0 -1px 0 rgba(255,255,255,0.12), 0 1px 0 rgba(255,255,255,0.08)',
}

export default function VaschettaDischi({
  L,
  posti,
  inerte = false,
  attiva = true,
  fuoco,
}: {
  L: number
  posti: PostoDisco[]
  inerte?: boolean
  // I pulsanti si possono premere (la custodia è aperta).
  attiva?: boolean
  // Il pulsante del disco da guardare: aperta la custodia, il focus va lì.
  fuoco?: { chiave: string; ref: RefObject<HTMLButtonElement> }
}) {
  const uno = posti.length === 1
  // Quanto grandi e in quante colonne, perché ci stiano tutti (vedi disposizioneDischi).
  const { misura, colonne, carattere, spazio } = disposizioneDischi(L, Math.round(L * PROPORZIONE), posti.length)
  const incavo = Math.round(misura * LARGO_INCAVO)
  return (
    <div
      aria-hidden={inerte || undefined}
      className="h-full w-full rounded-[10px] p-[3%]"
      style={{ background: 'linear-gradient(135deg, #1e40af 0%, #1d4ed8 35%, #1e3a8a 70%, #172554 100%)' }}
    >
      <div
        // «safe»: quando i dischi sono tanti da scorrere, la prima fila resta
        // in cima invece di finire tagliata sopra il bordo (il centro
        // semplice la spingeva fuori, dove lo scorrimento non arriva).
        className={`flex h-full w-full rounded-md border border-black/60 ${uno ? 'flex-col items-center justify-center' : 'overflow-y-auto p-[4%] [align-items:safe_center] [justify-content:safe_center]'}`}
        style={{
          gap: uno ? L * 0.05 : undefined,
          background: 'linear-gradient(145deg, #142561 0%, #0c173d 45%, #070d24 100%)',
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06), inset 0 14px 30px rgba(255,255,255,0.04), inset 0 -24px 40px rgba(0,0,0,0.5)',
        }}
      >
        <Griglia uno={uno} larga={colonne * incavo + (colonne - 1) * spazio.colonne} spazio={`${spazio.righe}px ${spazio.colonne}px`}>
        {posti.map((p) => (
          <div key={p.chiave} className="flex shrink-0 flex-col items-center" style={{ width: incavo, order: p.ordine, gap: spazio.sotto }}>
            <div
              role={p.manca && !inerte ? 'img' : undefined}
              aria-label={p.manca && !inerte ? p.etichetta : undefined}
              title={p.manca && !inerte ? p.suggerimento : undefined}
              className="relative flex items-center justify-center rounded-full"
              style={{ width: incavo, height: incavo, ...INCAVO }}
            >
              {/* Le tacche per le dita, sul bordo dell'incavo: metà sotto il disco. */}
              {[{ top: '4.6%', left: '4.6%' }, { bottom: '4.6%', right: '4.6%' }].map((posto) => (
                <span
                  key={posto.top ?? 'giu'}
                  aria-hidden="true"
                  className="absolute h-[20%] w-[20%] rounded-full"
                  style={{ ...posto, background: '#070d24', boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.9), 0 1px 0 rgba(255,255,255,0.07)' }}
                />
              ))}
              {p.manca ? (
                // Il posto vuoto: il nome del film che manca è scritto sotto.
                <span aria-hidden="true" className="rounded-full border-2 border-dashed border-blue-300/25" style={{ width: misura, height: misura }} />
              ) : inerte ? (
                <span className="relative block rounded-full" style={{ width: misura, height: misura, boxShadow: OMBRA }}>
                  <Disco posto={p} misura={misura} />
                </span>
              ) : (
                <button
                  ref={fuoco?.chiave === p.chiave ? fuoco.ref : undefined}
                  type="button"
                  aria-label={p.etichetta}
                  title={p.suggerimento}
                  data-da-vedere={p.daVedere ? '' : undefined}
                  disabled={!attiva}
                  onClick={p.onClick}
                  className={`relative block rounded-full outline-none ring-projector ring-offset-2 ring-offset-[#0a1335] transition duration-500 focus-visible:ring-4 motion-reduce:transition-none ${
                    p.parte ? 'z-10 -translate-y-6 scale-110' : p.scelto ? '-translate-y-1 scale-105' : 'hover:scale-[1.03]'
                  } ${p.scelto ? 'ring-4' : p.segnato ? 'ring-2' : ''}`}
                  style={{ width: misura, height: misura, boxShadow: p.parte || p.scelto ? OMBRA_ALZATO : OMBRA }}
                >
                  <Disco posto={p} misura={misura} />
                  {p.visto && <span className="absolute bottom-0 right-0 rounded-full bg-black/80 px-1 text-xs text-emerald-300">✓</span>}
                  {/* Il disco scelto, o quello da cui continuare: il prossimo clic lo guarda. */}
                  {(p.scelto || p.segnato) && <span className="absolute left-0 top-0 rounded-full bg-projector px-1 text-xs font-bold text-black">▶</span>}
                </button>
              )}
              {/* Il perno, col disco infilato (o da solo, dove il disco manca). */}
              {!p.parte && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[9%] w-[9%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/70"
                  style={{ background: 'conic-gradient(#1e3a8a 0 12%, #0b1535 12% 25%, #1e3a8a 25% 37%, #0b1535 37% 50%, #1e3a8a 50% 62%, #0b1535 62% 75%, #1e3a8a 75% 87%, #0b1535 87%)', boxShadow: '0 1px 2px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.25)' }}
                />
              )}
            </div>
            {!uno && (
              <span
                aria-hidden="true"
                data-scritta={p.scritta}
                className={`block w-full overflow-hidden text-center font-medium ${p.manca ? 'text-blue-200/40' : p.scelto ? 'text-projector' : 'text-blue-100/80'} ${SCRITTA}`}
                style={{ fontSize: carattere, lineHeight: 1.2, maxHeight: '2.4em' }}
              />
            )}
          </div>
        ))}
        </Griglia>
        {/* Il marchio stampato nella plastica, sotto il disco. */}
        {uno && (
          <span
            aria-hidden="true"
            data-scritta="CINETECA · HD"
            className={`font-bold uppercase tracking-[0.4em] text-[#0a1335] ${SCRITTA}`}
            style={{ fontSize: Math.max(9, L * 0.03), textShadow: '0 1px 0 rgba(255,255,255,0.14), 0 -1px 0 rgba(0,0,0,0.7)' }}
          />
        )}
      </div>
    </div>
  )
}

// Le file dei dischi, larghe quanto le colonne scelte: l'ultima fila, se
// incompleta, sta al centro. Un disco solo non ne ha bisogno.
function Griglia({ uno, larga, spazio, children }: { uno: boolean; larga: number; spazio: string; children: ReactNode }) {
  if (uno) return <>{children}</>
  return (
    <div className="flex shrink-0 flex-wrap content-start items-start justify-center" style={{ width: larga, gap: spazio }}>
      {children}
    </div>
  )
}

const OMBRA = '0 5px 12px rgba(0,0,0,0.75)'
const OMBRA_ALZATO = '0 18px 30px rgba(0,0,0,0.8)'

// Il disco: il bordo d'argento, la locandina serigrafata, le scritte, l'anello
// trasparente intorno al foro e il riflesso. Gira in un involucro suo: la
// rotazione sul pulsante si mangiava il sollevamento.
function Disco({ posto: p, misura }: { posto: PostoDisco; misura: number }) {
  const poster = posterUrl(p.poster, misura > 260 ? 'w500' : 'w342')
  const carattere = Math.max(7, misura * 0.062)
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden rounded-full ${p.parte ? 'animate-spin' : ''}`}
      style={{ background: 'conic-gradient(from 20deg, #f4f4f5, #a1a1aa, #e4e4e7, #71717a, #f4f4f5, #a1a1aa, #e4e4e7, #71717a, #f4f4f5)', animationDuration: '0.6s' }}
    >
      <span className="absolute inset-[2.5%] overflow-hidden rounded-full bg-gradient-to-b from-theatre-700 to-curtain-dark">
        {/* La locandina dall'alto: è lì che di solito c'è il soggetto. */}
        {poster && <img src={poster} alt="" draggable={false} className="h-full w-full object-cover" style={{ objectPosition: '50% 22%' }} />}
        {/* Scuro in alto e in basso, dove stanno le scritte. */}
        <span className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.6)_0%,transparent_26%,transparent_58%,rgba(0,0,0,0.82)_100%)]" />
      </span>
      <span
        data-scritta={p.sopra}
        className={`absolute inset-x-[22%] top-[9%] overflow-hidden whitespace-nowrap text-center font-bold uppercase tracking-[0.25em] text-white/85 ${SCRITTA}`}
        style={{ fontSize: carattere * 0.72 }}
      />
      <span className="absolute inset-x-[19%] bottom-[8%] flex flex-col items-center text-center text-white drop-shadow-[0_1px_2px_black]">
        <span data-scritta={p.scritta} className={`block w-full overflow-hidden font-display ${SCRITTA}`} style={{ fontSize: carattere, lineHeight: 1.1, maxHeight: '2.2em' }} />
        {p.sotto && <span data-scritta={p.sotto} className={`font-bold text-projector ${SCRITTA}`} style={{ fontSize: carattere * 0.8 }} />}
      </span>
      {/* L'anello trasparente e il foro. */}
      <span
        className="absolute left-1/2 top-1/2 h-[30%] w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background: 'radial-gradient(circle, #060b1f 0 31%, rgba(226,232,240,0.9) 32% 36%, rgba(148,163,184,0.55) 37% 62%, rgba(226,232,240,0.75) 63% 68%, rgba(113,113,122,0.6) 69% 100%)',
          boxShadow: '0 0 0 1px rgba(0,0,0,0.35)',
        }}
      />
      {/* Il riflesso: due spicchi di luce, come su ogni disco. */}
      <span className="absolute inset-0 rounded-full mix-blend-screen" style={{ background: 'conic-gradient(from 210deg, transparent 0 6%, rgba(255,255,255,0.3) 13%, transparent 21% 52%, rgba(255,255,255,0.16) 60%, transparent 68%)' }} />
    </span>
  )
}
