import { memo, type FocusEvent } from 'react'
import { ATTRIBUTO_POSTO } from '../lib/postoSulloScaffale'
import { ALTEZZA_MODULO, LARGHEZZA_MODULO, MISURE, quantiDischi, type Blocco, type Custodia, type Modulo } from '../lib/negozio'
import CopertinaCustodia from './CopertinaCustodia'
import { FERMO_NEL_DISEGNO, NITIDEZZA, SPORGENZA, piano, u } from './salaNegozio'

// Un modulo dello scaffale: il cartello del reparto e quattro ripiani di
// custodie con la copertina in vista, come nei videonoleggi.
export const ModuloScaffale = memo(function ModuloScaffale({
  modulo: m,
  onScegli,
  onFocus,
}: {
  modulo: Modulo
  onScegli: (c: Custodia) => void
  onFocus: (m: Modulo, e: FocusEvent) => void
}) {
  // Un modulo con un reparto solo lo dice nel cartello grande; con più reparti
  // il cartello li elenca, e ognuno ha il suo cartellino sul ripiano dove
  // comincia.
  const solo = m.blocchi.length === 1 ? m.blocchi[0] : null
  // Con più reparti il cartello li elenca tutti (al più quattro, uno per
  // ripiano), rimpicciolito quanto serve: col primo e l'ultimo soli
  // («Fantascienza – Thriller») sembravano due generi.
  const elenco = m.blocchi.map((b) => (b.lettere ? `${b.reparto} ${b.lettere}` : b.reparto)).join(' · ')
  const corpo = solo ? 34 : Math.max(14, Math.min(26, 560 / Math.max(elenco.length, 1)))
  const vuoti = MISURE.ripiani - m.blocchi.reduce((n, b) => n + b.righe.length, 0)
  // Un soffio davanti alla faccia della gondola, per non contendersi lo stesso piano.
  const posto = piano(m.x + m.verso, ALTEZZA_MODULO / 2, m.z, u(LARGHEZZA_MODULO), u(ALTEZZA_MODULO), { y: m.verso * 90 })
  return (
    <div
      onFocus={(e) => onFocus(m, e)}
      className="flex flex-col"
      style={{
        ...posto,
        transform: `${posto.transform} scale3d(${1 / NITIDEZZA}, ${1 / NITIDEZZA}, ${1 / NITIDEZZA})`,
        transformStyle: 'preserve-3d',
        backfaceVisibility: 'hidden',
        // Il fondo dei ripiani, in ombra sotto il ripiano di sopra: un disegno
        // solo per tutto il modulo, non uno per ripiano.
        background: `linear-gradient(#15111c, #2d2638 55%) 0 ${u(MISURE.insegna)}px / 100% ${u(MISURE.ripiano)}px repeat-y, #1c1724`,
      }}
    >
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden bg-curtain-dark font-display text-projector"
        style={{ height: u(MISURE.insegna), fontSize: u(corpo), letterSpacing: '0.06em', boxShadow: `inset 0 -${u(3)}px 0 rgb(var(--colour-projector) / 0.6)` }}
      >
        {solo?.primo ? (
          <div className="truncate px-4">
            <h2 className="inline">{solo.reparto}</h2>
            {solo.lettere && <Lettere lettere={solo.lettere} />}
          </div>
        ) : (
          <span aria-hidden="true" className="truncate px-4 opacity-80">
            {solo ? (
              <>
                {solo.reparto}
                {solo.lettere && <Lettere lettere={solo.lettere} />}
              </>
            ) : (
              elenco
            )}
          </span>
        )}
      </div>
      {m.blocchi.map((b) => (
        <PezzoDiScaffale key={b.reparto} blocco={b} cartellino={!solo} onScegli={onScegli} />
      ))}
      {Array.from({ length: vuoti }, (_, i) => (
        <Ripiano key={`vuoto-${i}`} fila={[]} onScegli={onScegli} />
      ))}
      <div aria-hidden="true" className="shrink-0 bg-[#1c1724]" style={{ height: u(MISURE.base) }} />
    </div>
  )
})

// Un reparto sul modulo: i suoi ripiani, e, se il modulo è condiviso, il
// cartellino col nome sul primo, come i divisori dei negozi.
function PezzoDiScaffale({ blocco: b, cartellino, onScegli }: { blocco: Blocco; cartellino: boolean; onScegli: (c: Custodia) => void }) {
  // Dove c'è il cartellino, la prima guida starebbe sotto: le lettere le dice già lui.
  const prima = b.righe[0]?.[0]?.id
  const guide = cartellino && b.guide && prima ? Object.fromEntries(Object.entries(b.guide).filter(([id]) => id !== prima)) : b.guide
  return (
    <section aria-label={`Reparto ${b.reparto}`} className="relative shrink-0" style={{ transformStyle: 'preserve-3d' }}>
      {b.righe.map((fila, r) => (
        <Ripiano key={r} fila={fila} guide={guide} onScegli={onScegli} />
      ))}
      {cartellino && (
        <div
          className="absolute left-0 top-0 max-w-[70%] truncate rounded-br-md bg-curtain-dark px-3 font-display text-projector"
          style={{ fontSize: u(13), lineHeight: `${u(16)}px`, letterSpacing: '0.06em', transform: `translateZ(${u(SPORGENZA) + 1}px)`, backfaceVisibility: 'hidden' }}
        >
          {b.primo ? <h2 className="inline">{b.reparto}</h2> : <span aria-hidden="true">{b.reparto}</span>}
          {b.lettere && <Lettere lettere={b.lettere} />}
        </div>
      )}
    </section>
  )
}

// Le lettere di un pezzo di reparto che continua su più moduli, accanto al
// nome: «Horror A–F». Si leggono anche col lettore di schermo.
function Lettere({ lettere }: { lettere: string }) {
  return (
    <>
      {' '}
      <span className="text-zinc-100">{lettere}</span>
    </>
  )
}

export function Ripiano({ fila, guide, onScegli }: { fila: Custodia[]; guide?: Record<string, string>; onScegli: (c: Custodia) => void }) {
  return (
    <div className="relative shrink-0" style={{ height: u(MISURE.ripiano), transformStyle: 'preserve-3d' }}>
      {/* Le custodie, appoggiate sul bordo del ripiano. */}
      <div
        className="absolute inset-0 flex items-end border-[#72667f]"
        style={{
          backfaceVisibility: 'hidden',
          transform: `translateZ(${u(SPORGENZA)}px)`,
          ...FERMO_NEL_DISEGNO,
          borderBottomWidth: u(5),
          gap: u(MISURE.passo - MISURE.custodiaL),
          padding: `0 ${u(MISURE.bordo + (MISURE.passo - MISURE.custodiaL) / 2)}px ${u(1)}px`,
        }}
      >
        {fila.map((c) =>
          guide?.[c.id] ? (
            // La guida della lettera, come le schede di plastica fra le
            // custodie: spunta sopra, nello spazio fra una e l'altra.
            <span key={c.id} className="relative shrink-0" style={{ transformStyle: 'preserve-3d' }}>
              <span
                aria-hidden="true"
                data-guida={guide[c.id]}
                className="absolute flex items-center justify-center rounded-t-sm bg-[#f4efdc]/90 font-semibold text-zinc-700 shadow"
                style={{ left: -u(MISURE.passo - MISURE.custodiaL) / 2 - u(5.5), bottom: u(MISURE.custodiaA) - u(3), width: u(11), height: u(11), fontSize: u(8), lineHeight: 1 }}
              >
                {guide[c.id]}
              </span>
              <CopertinaSulloScaffale custodia={c} onScegli={onScegli} />
            </span>
          ) : (
            <CopertinaSulloScaffale key={c.id} custodia={c} onScegli={onScegli} />
          ),
        )}
      </div>
      {/* Il ripiano che sporge. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0"
        style={{ height: u(SPORGENZA), transformOrigin: '50% 100%', transform: 'rotateX(-90deg)', background: '#5b5069', ...FERMO_NEL_DISEGNO }}
      />
    </div>
  )
}


export function CopertinaSulloScaffale({ custodia: c, onScegli }: { custodia: Custodia; onScegli: (c: Custodia) => void }) {
  const cofanetto = c.tipo === 'cofanetto'
  // Quante stagioni o quanti film, e se è visto: sul cartellino appeso al
  // bordo del ripiano, sotto la custodia, come il prezzo in un negozio. Sulla
  // copertina un bollino ne copriva il titolo (e piccolo com'è andava su due
  // righe, mezza locandina). «Serie» non si scrive: lo dice già la corsia.
  const cartellino = [quantiDischi(c), c.disco.stato === 'visto' ? '✓' : null].filter(Boolean).join(' ')
  return (
    <span className="relative shrink-0">
      <button
        type="button"
        aria-label={c.parti ? `${c.titolo} (film in ${c.dischi.length} parti)` : cofanetto ? `${c.titolo} (cofanetto, ${c.dischi.length} film)` : `${c.titolo}${c.anno ? ` (${c.anno.slice(0, 4)})` : ''}`}
        title={c.titolo}
        // Ciò che il mirino cerca al centro dello schermo (vedi useCamminata).
        data-custodia=""
        // Il suo posto: la custodia presa vola da qui, e ci torna (vedi useVoloScaffale).
        {...{ [ATTRIBUTO_POSTO]: c.id }}
        onClick={() => onScegli(c)}
        // Si alza di colpo, senza `transition`: durante un'animazione il browser
        // porta la custodia su un livello grafico suo e alla fine la rimette
        // nello scaffale, e a ogni cambio di livelli lo scaffale intero (disegnato
        // al doppio, vedi nitidezzaPer) si ridisegnava da capo: per un fotogramma
        // restava vuoto, un lampo ogni volta che il mirino passava su una copertina.
        className="relative block overflow-hidden rounded bg-zinc-800 shadow-[4px_4px_8px_rgba(0,0,0,0.6)] outline-none ring-projector hover:-translate-y-2 focus-visible:-translate-y-2 focus-visible:ring-4 data-[mirata]:-translate-y-2 data-[mirata]:ring-4"
        style={{
          width: u(MISURE.custodiaL),
          height: u(MISURE.custodiaA),
          // Un cofanetto (o una serie con più stagioni) è più spesso: si vedono i
          // dorsi delle custodie dietro.
          boxShadow: cofanetto || c.dischi.length > 1 ? '3px -3px 0 #3f3f46, 6px -6px 0 #27272a, 8px 8px 10px rgba(0,0,0,0.6)' : undefined,
        }}
      >
        <CopertinaCustodia custodia={c} misura="w185" />
      </button>
      {cartellino && (
        // Appeso al bordo del ripiano (il margine e il bordo sotto le custodie),
        // nello spazio fra il ripiano e le custodie di quello sotto.
        <span
          data-cartellino=""
          className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap rounded-b-sm bg-[#f4efdc] font-semibold text-zinc-800 shadow"
          style={{ marginTop: u(6), fontSize: u(6.5), lineHeight: `${u(9)}px`, padding: `0 ${u(3)}px` }}
        >
          {cartellino}
        </span>
      )}
    </span>
  )
}
