import { memo, type CSSProperties, type FocusEvent } from 'react'
import { posterUrl } from '../lib/tmdb'
import { ALTEZZA_MODULO, LARGHEZZA_MODULO, MISURE, intervallo, type Blocco, type Custodia, type Modulo, type Pianta, type Posa } from '../lib/negozio'
import { useCamminata } from '../lib/useCamminata'

// La sala del videonoleggio, in 3D col CSS: ogni parete, scaffale e custodia
// è un elemento della pagina girato nello spazio, non un disegno su un
// canvas. Costa meno di una libreria 3D, e soprattutto le custodie restano
// pulsanti veri: si cliccano, si raggiungono con Tab e i test le trovano per
// nome come in ogni altra pagina. Come ci si muove sta in useCamminata.

// Ogni piano dice al browser che la sua trasformazione cambierà: così lo
// disegna una volta e poi lo sposta soltanto, invece di ridisegnarlo alla
// nuova grandezza a ogni passo (misurato camminando in una corsia: dieci
// volte meno ridisegni). Il prezzo è che resta alla risoluzione del primo
// disegno, e da vicino sfocherebbe: per questo gli scaffali sono disegnati in
// grande e rimpiccioliti (vedi NITIDEZZA).
const FERMO_NEL_DISEGNO: CSSProperties = { willChange: 'transform' }

// Un piano nello spazio: centrato in (x, altezza, z), girato di `y` gradi
// attorno alla verticale e di `x` attorno all'orizzontale.
function piano(x: number, altezza: number, z: number, larghezza: number, alto: number, giro: { y?: number; x?: number } = {}): CSSProperties {
  return {
    position: 'absolute',
    left: -larghezza / 2,
    top: -alto / 2,
    width: larghezza,
    height: alto,
    transform: `translate3d(${x}px, ${-altezza}px, ${z}px) rotateY(${giro.y ?? 0}deg) rotateX(${giro.x ?? 0}deg)`,
    ...FERMO_NEL_DISEGNO,
  }
}

// Più alta degli scaffali: sopra le gondole c'è posto per i cartelli appesi.
const ALTEZZA_SALA = 680
const PASSO_GONDOLE = MISURE.profondita + MISURE.corridoio
// La parete: scura, con una fascia del colore del proiettore ad altezza
// d'occhio alto. Gira tutta la sala e ne disegna gli spigoli.
const PARETE = 'linear-gradient(#33223f 0 34%, rgb(var(--colour-projector) / 0.85) 34% 38%, #241a30 38% 100%)'
// Le pareti di lato, un tono più scure: è la differenza di luce che fa
// leggere lo spigolo. Un colore e non un filtro: un filtro costringerebbe il
// browser a ridisegnare la parete a ogni passo.
const PARETE_IN_OMBRA = 'linear-gradient(#291b33 0 34%, rgb(var(--colour-projector) / 0.65) 34% 38%, #1c1426 38% 100%)'

export default function Negozio3D({
  pianta,
  ingresso,
  destinazione,
  inPausa,
  onScegli,
}: {
  pianta: Pianta
  // Cambia quando si cambia reparto: si torna all'ingresso.
  ingresso: string
  // «Vai al reparto»: dove portarsi. `n` cambia a ogni richiesta, anche per
  // lo stesso posto.
  destinazione: { posa: Posa; n: number } | null
  // Con una custodia in mano la sala non risponde ai tasti.
  inPausa: boolean
  onScegli: (c: Custodia) => void
}) {
  const { contenitore, sala, prospettiva, trasformazione, bloccato, mirata, iniziaSguardo, clic, segui, tieni } = useCamminata({ pianta, ingresso, destinazione, inPausa })

  const s = pianta.stanza
  const larghezza = s.x1 - s.x0
  const profondita = s.z1 - s.z0
  const cx = (s.x0 + s.x1) / 2
  const cz = (s.z0 + s.z1) / 2
  // Le plafoniere stanno sopra le corsie: la prima a mezzo passo dalla prima gondola.
  const luci = pianta.gondole.length > 0 ? pianta.gondole[0].x0 - s.x0 + MISURE.profondita / 2 : 0

  return (
    <div
      ref={contenitore}
      className="relative h-full w-full cursor-grab touch-none select-none overflow-clip bg-black active:cursor-grabbing"
      style={{ perspective: prospettiva }}
      onPointerDown={iniziaSguardo}
      onClickCapture={clic}
    >
      <div ref={sala} data-testid="sala" className="absolute left-1/2 top-1/2" style={{ transformStyle: 'preserve-3d', transform: trasformazione }}>
        {/* Il pavimento a piastrelle: le righe che corrono verso il fondo sono
            ciò che fa leggere la profondità a colpo d'occhio. */}
        <div
          aria-hidden="true"
          style={{
            ...piano(cx, 0, cz, larghezza, profondita, { x: 90 }),
            background:
              'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.55) 100%), repeating-conic-gradient(#27356e 0 25%, #1a2450 0 50%) 0 0 / 160px 160px',
          }}
        />
        {/* Il soffitto, con le file di plafoniere sopra le corsie. */}
        <div
          aria-hidden="true"
          style={{
            ...piano(cx, ALTEZZA_SALA, cz, larghezza, profondita, { x: -90 }),
            background: `repeating-linear-gradient(90deg, #17171f 0 ${PASSO_GONDOLE / 2 - 30}px, #fff6dc ${PASSO_GONDOLE / 2 - 30}px ${PASSO_GONDOLE / 2 + 30}px, #17171f ${PASSO_GONDOLE / 2 + 30}px ${PASSO_GONDOLE}px) ${luci}px 0`,
          }}
        />
        {/* Le pareti, con la fascia colorata che gira tutta la sala. In fondo
            l'insegna: è ciò che si vede in fondo alla corsia entrando. */}
        <div aria-hidden="true" style={{ ...piano(cx, ALTEZZA_SALA / 2, s.z0, larghezza, ALTEZZA_SALA), background: PARETE }}>
          <p
            className="absolute inset-x-0 text-center font-display text-projector"
            style={{ top: 150, fontSize: 190, lineHeight: 1, letterSpacing: '0.12em', textShadow: '0 0 24px rgb(var(--colour-projector)), 0 0 70px rgb(var(--colour-projector) / 0.6)' }}
          >
            Ciak Video
          </p>
        </div>
        <div aria-hidden="true" style={{ ...piano(cx, ALTEZZA_SALA / 2, s.z1, larghezza, ALTEZZA_SALA, { y: 180 }), background: PARETE }}>
          {/* La porta a vetri da cui si è entrati. */}
          <div className="absolute bottom-0 left-1/2 h-[330px] w-[280px] -translate-x-1/2 border-[6px] border-zinc-500 bg-sky-950" />
        </div>
        <div aria-hidden="true" style={{ ...piano(s.x0, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: 90 }), background: PARETE_IN_OMBRA }} />
        <div aria-hidden="true" style={{ ...piano(s.x1, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: -90 }), background: PARETE_IN_OMBRA }} />

        {/* Le gondole: il ripiano in cima, le due teste e le due facce lunghe.
            Le facce chiudono i posti rimasti senza modulo: senza, da un lato
            si vedrebbe attraverso lo scaffale. In testa, appeso, il cartello
            coi reparti che la gondola ospita: si legge dall'ingresso. */}
        {pianta.gondole.map((g, i) => {
          const gx = (g.x0 + g.x1) / 2
          const gz = (g.z0 + g.z1) / 2
          const lungo = g.z1 - g.z0
          const spesso = g.x1 - g.x0
          const alto = ALTEZZA_MODULO - MISURE.insegna
          return (
            <div key={i} aria-hidden="true" style={{ transformStyle: 'preserve-3d' }}>
              <div style={{ ...piano(gx, alto, gz, spesso, lungo, { x: 90 }), background: '#4a4158' }} />
              <div style={{ ...piano(gx, alto / 2, g.z1, spesso, alto), backfaceVisibility: 'hidden', background: 'linear-gradient(#3b3349, #2a2435)' }} />
              <div style={{ ...piano(gx, alto / 2, g.z0, spesso, alto, { y: 180 }), backfaceVisibility: 'hidden', background: 'linear-gradient(#3b3349, #2a2435)' }} />
              <div style={{ ...piano(g.x1, alto / 2, gz, lungo, alto, { y: 90 }), backfaceVisibility: 'hidden', background: '#221c2b' }} />
              <div style={{ ...piano(g.x0, alto / 2, gz, lungo, alto, { y: -90 }), backfaceVisibility: 'hidden', background: '#221c2b' }} />
            </div>
          )
        })}

        {/* Il cartello appeso all'ingresso di ogni corsia: la sezione, e cosa
            c'è dentro. Ha due facce: si legge entrando e tornando indietro. */}
        {pianta.corsie.map((c, i) =>
          [0, 180].map((y) => (
            <div
              key={`${i}-${y}`}
              aria-hidden="true"
              className="flex flex-col items-center justify-center rounded-md border-2 border-projector/70 bg-black/85 px-3 text-center font-display text-projector"
              style={{ ...piano(c.x, ALTEZZA_MODULO + 90, pianta.gondole[0].z1 - 20, 380, 120, { y }), backfaceVisibility: 'hidden', lineHeight: 1.05, letterSpacing: '0.06em' }}
            >
              <span style={{ fontSize: 46 }}>{c.sezione}</span>
              <span className="text-zinc-200" style={{ fontSize: 26 }}>
                {intervallo(c.reparti)}
              </span>
            </div>
          )),
        )}

        {pianta.moduli.map((m) => (
          <ModuloScaffale key={m.chiave} modulo={m} onScegli={onScegli} onFocus={segui} />
        ))}
      </div>

      {/* Col puntatore catturato: il mirino al centro, e sotto il titolo della
          custodia che ha davanti. Non devono intercettare nulla: è attraverso
          di loro che si guarda cosa c'è al centro. */}
      {bloccato && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full border-2 ${mirata ? 'border-projector bg-projector/60' : 'border-white/80'}`} />
          <p role="status" className="absolute top-[calc(50%+1.25rem)] min-h-[1.75rem] rounded-lg bg-black/70 px-3 py-1 text-sm text-zinc-100 empty:hidden">
            {mirata}
          </p>
        </div>
      )}
      <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-black/60 px-3 py-1 text-center text-xs text-zinc-300">
        {bloccato ? 'Muovi il mouse per guardarti intorno · clic per prendere la custodia al centro · Esc libera il mouse' : 'Clicca nella sala per guardarti intorno col mouse'}
      </p>

      {/* I comandi a schermo, per il tablet e per chi preferisce il mouse. */}
      <div className="absolute bottom-4 right-4 grid grid-cols-3 gap-1" onPointerDown={(e) => e.stopPropagation()}>
        <span />
        <button type="button" aria-label="Avanti" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowUp')}>
          ▲
        </button>
        <span />
        <button type="button" aria-label="Gira a sinistra" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowLeft')}>
          ◀
        </button>
        <button type="button" aria-label="Indietro" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowDown')}>
          ▼
        </button>
        <button type="button" aria-label="Gira a destra" className="btn-ghost h-11 w-11 bg-black/50 p-0" {...tieni('ArrowRight')}>
          ▶
        </button>
      </div>
    </div>
  )
}

// Un modulo dello scaffale: il cartello del reparto e quattro ripiani di
// custodie con la copertina in vista, come nei videonoleggi. I ripiani
// sporgono e le custodie ci stanno appoggiate sopra, un po' avanti rispetto
// al fondo: camminando scorrono a velocità diverse, ed è questo che dà
// spessore allo scaffale invece di farlo sembrare un manifesto.
const SPORGENZA = 14
// Gli scaffali si disegnano al doppio e si rimpiccioliscono della metà: alla
// distanza da cui si guarda uno scaffale le copertine sono a schermo circa il
// doppio della loro misura, e disegnate in piccolo verrebbero sfocate. Più di
// così costerebbe memoria (cresce col quadrato) senza guadagno: le locandine
// stesse non hanno più dettaglio.
const NITIDEZZA = 2
const u = (n: number) => n * NITIDEZZA

const ModuloScaffale = memo(function ModuloScaffale({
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
        style={{ height: u(MISURE.insegna), fontSize: u(solo ? 34 : 24), letterSpacing: '0.08em', boxShadow: `inset 0 -${u(3)}px 0 rgb(var(--colour-projector) / 0.6)` }}
      >
        {solo?.primo ? (
          <h2 className="truncate px-4">{solo.reparto}</h2>
        ) : (
          <span aria-hidden="true" className="truncate px-4 opacity-80">
            {solo ? solo.reparto : intervallo(m.blocchi.map((b) => b.reparto))}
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
  return (
    <section aria-label={`Reparto ${b.reparto}`} className="relative shrink-0" style={{ transformStyle: 'preserve-3d' }}>
      {b.righe.map((fila, r) => (
        <Ripiano key={r} fila={fila} onScegli={onScegli} />
      ))}
      {cartellino && (
        <div
          className="absolute left-0 top-0 max-w-[70%] truncate rounded-br-md bg-curtain-dark px-3 font-display text-projector"
          style={{ fontSize: u(13), lineHeight: `${u(16)}px`, letterSpacing: '0.06em', transform: `translateZ(${u(SPORGENZA) + 1}px)`, backfaceVisibility: 'hidden' }}
        >
          {b.primo ? <h2>{b.reparto}</h2> : <span aria-hidden="true">{b.reparto}</span>}
        </div>
      )}
    </section>
  )
}

function Ripiano({ fila, onScegli }: { fila: Custodia[]; onScegli: (c: Custodia) => void }) {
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
        {fila.map((c) => (
          <CopertinaSulloScaffale key={c.id} custodia={c} onScegli={onScegli} />
        ))}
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

function CopertinaSulloScaffale({ custodia: c, onScegli }: { custodia: Custodia; onScegli: (c: Custodia) => void }) {
  const url = c.copertina ?? posterUrl(c.poster, 'w185')
  const cofanetto = c.tipo === 'cofanetto'
  return (
    <button
      type="button"
      aria-label={cofanetto ? `${c.titolo} (cofanetto, ${c.dischi.length} film)` : `${c.titolo}${c.anno ? ` (${c.anno.slice(0, 4)})` : ''}`}
      title={c.titolo}
      // Ciò che il mirino cerca al centro dello schermo (vedi useCamminata).
      data-custodia=""
      onClick={() => onScegli(c)}
      className="relative shrink-0 overflow-hidden rounded bg-zinc-800 shadow-[4px_4px_8px_rgba(0,0,0,0.6)] outline-none ring-projector transition-transform hover:-translate-y-2 focus-visible:-translate-y-2 focus-visible:ring-4 data-[mirata]:-translate-y-2 data-[mirata]:ring-4"
      style={{
        width: u(MISURE.custodiaL),
        height: u(MISURE.custodiaA),
        // Un cofanetto è più spesso: si vedono i dorsi delle custodie dietro.
        boxShadow: cofanetto ? '3px -3px 0 #3f3f46, 6px -6px 0 #27272a, 8px 8px 10px rgba(0,0,0,0.6)' : undefined,
      }}
    >
      {url ? (
        <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-b from-theatre-700 to-theatre-900 p-1 text-center text-sm font-semibold leading-tight text-zinc-200">
          {c.titolo}
        </span>
      )}
      {c.tipo === 'serie' && <span className="absolute inset-x-0 top-0 bg-curtain/90 text-xs font-bold uppercase tracking-wider text-white">Serie</span>}
      {cofanetto && <span className="absolute inset-x-0 top-0 bg-projector/90 text-xs font-bold uppercase tracking-wider text-black">{c.dischi.length} film</span>}
      {c.disco.stato === 'visto' && <span className="absolute bottom-1 right-1 rounded-full bg-black/70 px-1 text-sm text-emerald-300">✓</span>}
    </button>
  )
}
