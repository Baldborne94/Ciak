import { memo, useState } from 'react'
import { ALTEZZA_MODULO, MISURE, intervallo, type Custodia, type Pianta } from '../lib/negozio'
import { useCamminata, type Destinazione } from '../lib/useCamminata'
import { RIDUZIONE as R, piano, pianoLieve } from './salaNegozio'
import { ModuloScaffale } from './ScaffaleNegozio'
import ArrediNegozio from './ArrediNegozio'
import SalaCinema from './SalaCinema'
import LevettaNegozio from './LevettaNegozio'
import { suTouch } from '../lib/dispositivo'
import { arredo3D } from '../lib/moduliInVista'
import { posterUrl } from '../lib/tmdb'
import { CINEMA, type Fase } from '../lib/salaCinema'
import type { Arredo } from '../lib/negozioArredo'

// La sala del videonoleggio, in 3D col CSS: ogni parete, scaffale e custodia
// è un elemento della pagina girato nello spazio, non un disegno su un
// canvas. Costa meno di una libreria 3D, e soprattutto le custodie restano
// pulsanti veri: si cliccano, si raggiungono con Tab e i test le trovano per
// nome come in ogni altra pagina. Come ci si muove sta in useCamminata.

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
// Le pareti si riducono solo a metà (vedi pianoLieve): la fascia, a un quarto,
// si sfocava. Pavimento e soffitto reggono il quarto.
const RP = 2

// Memorizzata: la pagina intorno si aggiorna spesso (le stagioni delle serie
// arrivano una alla volta, i registi dal catalogo…), e ridisegnare centinaia di
// custodie per niente faceva scattare la sala proprio all'apertura.
export default memo(Negozio3D)

function Negozio3D({
  pianta,
  ingresso,
  destinazione,
  inPausa,
  onScegli,
  onVai,
  arredo = null,
  proiezione = null,
}: {
  pianta: Pianta
  // L'arredamento: insegna, espositore, quadri. Senza, la sala nuda.
  arredo?: Arredo | null
  // Cambia quando si cambia reparto: si torna all'ingresso.
  ingresso: string
  // «Vai al reparto»: dove portarsi. `n` cambia a ogni richiesta, anche per
  // lo stesso posto.
  destinazione: Destinazione | null
  // Con una custodia in mano la sala non risponde ai tasti.
  inPausa: boolean
  onScegli: (c: Custodia) => void
  // Il film che sta per cominciare nella sala cinema, e a che punto è.
  // `cosa`: il disco, per la sua etichetta (la locandina del film).
  proiezione?: { fase: Fase; titolo: string; numero: number | null; cosa?: { poster: string | null } } | null
  // Dalla pianta del negozio: portarsi davanti a un reparto.
  onVai?: (sezione: string, reparto: string) => void
}) {
  const { contenitore, sala, prospettiva, trasformazione, bloccato, mirata, iniziaSguardo, clic, segui, tieni, muoviLevetta } = useCamminata({ pianta, ingresso, destinazione, inPausa })
  // Sul telefono e sul tablet si cammina col dito: la levetta.
  const [touch] = useState(suTouch)

  const s = pianta.stanza
  const c = pianta.cinema
  const inSala = !!c && !!proiezione && proiezione.fase !== 'buio'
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
      {/* In sala, la cineteca alle spalle si nasconde (index.css, `data-in-sala`):
          il browser non compone più a ogni fotogramma le sue centinaia di
          piani, e il cammino in sala è fluido. Succede nel buio del passaggio,
          quando non la si vede comunque. */}
      <div ref={sala} data-testid="sala" data-in-sala={inSala ? '' : undefined} className="absolute left-1/2 top-1/2" style={{ transformStyle: 'preserve-3d', transform: trasformazione }}>
        {/* Il pavimento a piastrelle: le righe che corrono verso il fondo sono
            ciò che fa leggere la profondità a colpo d'occhio. */}
        <div
          aria-hidden="true"
          style={{
            ...pianoLieve(cx, 0, cz, larghezza, profondita, { x: 90 }),
            background: `radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.55) 100%), repeating-conic-gradient(#27356e 0 25%, #1a2450 0 50%) 0 0 / ${160 / R}px ${160 / R}px`,
          }}
        />
        {/* Il soffitto, con le file di plafoniere sopra le corsie. */}
        <div
          aria-hidden="true"
          style={{
            ...pianoLieve(cx, ALTEZZA_SALA, cz, larghezza, profondita, { x: -90 }),
            background: `repeating-linear-gradient(90deg, #17171f 0 ${(PASSO_GONDOLE / 2 - 30) / R}px, #fff6dc ${(PASSO_GONDOLE / 2 - 30) / R}px ${(PASSO_GONDOLE / 2 + 30) / R}px, #17171f ${(PASSO_GONDOLE / 2 + 30) / R}px ${PASSO_GONDOLE / R}px) ${luci / R}px 0`,
          }}
        />
        {/* Le pareti, con la fascia colorata che gira tutta la sala. In fondo
            l'insegna e, con la sala cinema, la sua porta: è ciò che si vede in
            fondo alla corsia entrando. La parete di fondo è in pezzi intorno
            alla porta, e da dietro non si vede: lì c'è la parete della sala. */}
        {(c
          ? [
              { x: (s.x0 + c.porta.x0) / 2, l: c.porta.x0 - s.x0, y: ALTEZZA_SALA / 2, h: ALTEZZA_SALA },
              { x: (c.porta.x1 + s.x1) / 2, l: s.x1 - c.porta.x1, y: ALTEZZA_SALA / 2, h: ALTEZZA_SALA },
              { x: (c.porta.x0 + c.porta.x1) / 2, l: c.porta.x1 - c.porta.x0, y: (ALTEZZA_SALA + CINEMA.altezzaPorta) / 2, h: ALTEZZA_SALA - CINEMA.altezzaPorta },
            ]
          : [{ x: cx, l: larghezza, y: ALTEZZA_SALA / 2, h: ALTEZZA_SALA }]
        ).map((p, i) => (
          <div
            key={i}
            aria-hidden="true"
            // La fascia sta alla stessa altezza su ogni pezzo: lo sfondo è quello della parete intera.
            style={{ ...pianoLieve(p.x, p.y, s.z0, p.l, p.h, {}, RP), backfaceVisibility: 'hidden', background: PARETE, backgroundSize: `100% ${ALTEZZA_SALA / RP}px` }}
          />
        ))}
        <p
          aria-hidden="true"
          className="text-center font-display text-projector"
          style={{ ...piano(cx, ALTEZZA_SALA - 105, s.z0 + 1, larghezza, 160), backfaceVisibility: 'hidden', fontSize: 150, lineHeight: '160px', letterSpacing: '0.12em', textShadow: '0 0 24px rgb(var(--colour-projector)), 0 0 70px rgb(var(--colour-projector) / 0.6)' }}
        >
          Cineteca
        </p>
        {c && (
          // Sopra la porta della sala: rossa e accesa quando si proietta.
          <div
            aria-hidden="true"
            className={`flex items-center justify-center rounded font-display transition-colors duration-500 ${proiezione ? 'bg-red-600 text-white' : 'bg-red-950 text-red-300'}`}
            style={{
              ...piano((c.porta.x0 + c.porta.x1) / 2, CINEMA.altezzaPorta + 28, s.z0 + 2, 230, 40),
              backfaceVisibility: 'hidden',
              fontSize: 24,
              letterSpacing: '0.18em',
              boxShadow: proiezione ? '0 0 30px 6px rgba(220,38,38,0.8)' : '0 0 10px rgba(127,29,29,0.6)',
            }}
          >
            {proiezione ? 'In proiezione' : 'Sala cinema'}
          </div>
        )}
        <div aria-hidden="true" style={{ ...pianoLieve(cx, ALTEZZA_SALA / 2, s.z1, larghezza, ALTEZZA_SALA, { y: 180 }, RP), background: PARETE }}>
          {/* La porta a vetri da cui si è entrati (nella misura ridotta della parete). */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 border-zinc-500 bg-sky-950" style={{ height: 330 / RP, width: 280 / RP, borderWidth: 6 / RP }} />
        </div>
        <div aria-hidden="true" style={{ ...pianoLieve(s.x0, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: 90 }, RP), background: PARETE_IN_OMBRA }} />
        <div aria-hidden="true" style={{ ...pianoLieve(s.x1, ALTEZZA_SALA / 2, cz, profondita, ALTEZZA_SALA, { y: -90 }, RP), background: PARETE_IN_OMBRA }} />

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
              {...arredo3D(c.x, pianta.gondole[0].z1 - 20, 190)}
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

        {c && (
          <SalaCinema
            cinema={c}
            altezza={ALTEZZA_SALA}
            fase={proiezione?.fase ?? null}
            titolo={proiezione?.titolo ?? null}
            numero={proiezione?.numero ?? null}
            copertina={posterUrl(proiezione?.cosa?.poster ?? null, 'w185')}
          />
        )}

        {arredo && <ArrediNegozio pianta={pianta} arredo={arredo} altezzaSala={ALTEZZA_SALA} onScegli={onScegli} onVai={onVai} />}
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
      {/* Col dito sta in alto: in basso ci sono la levetta e le frecce, e sul
          telefono la scritta ci finiva sopra. */}
      <p
        className={`pointer-events-none absolute left-1/2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-black/60 px-3 py-1 text-center text-xs text-zinc-300 ${touch ? 'top-3' : 'bottom-4'}`}
      >
        {bloccato
          ? 'Muovi il mouse per guardarti intorno · clic per prendere la custodia al centro · Esc libera il mouse'
          : touch
            ? 'Trascina per guardarti intorno · la levetta per camminare · tocca una custodia per prenderla'
            : 'Clicca nella sala per guardarti intorno col mouse'}
      </p>
      {touch && <LevettaNegozio onMuovi={muoviLevetta} />}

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
