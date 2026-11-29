import type { ReactNode } from 'react'
import { posterUrl } from '../lib/tmdb'
import { ALTEZZA_ESPOSITORE, ESPOSITORE, LARGHEZZA_MODULO, MISURE, type Custodia, type Decoro as DecoroSala, type Pianta } from '../lib/negozio'
import type { Arredo } from '../lib/negozioArredo'
import { NITIDEZZA, piano, u } from './salaNegozio'
import { Ripiano } from './ScaffaleNegozio'
import TabelloneNegozio from './TabelloneNegozio'

// L'arredamento del negozio: ciò che lo fa sembrare di qualcuno. L'insegna
// col nome del proprietario e il suo profilo cinefilo, l'espositore dei suoi
// consigliati all'ingresso, i suoi film preferiti incorniciati alle pareti, il
// tappeto di benvenuto e i neon nel colore del suo tema (quello del Profilo,
// che arriva con --colour-projector e --colour-curtain). Cosa mettere lo
// decide negozioArredo.ts; dove, arredaSala.

const NEON_1 = 'rgb(var(--colour-projector))'
const NEON_2 = 'rgb(var(--colour-curtain-light))'
const neon = (colore: string) => `0 0 6px ${colore}, 0 0 18px ${colore}, 0 0 42px ${colore}`

export default function ArrediNegozio({
  pianta,
  arredo,
  altezzaSala,
  onScegli,
  onVai,
}: {
  pianta: Pianta
  arredo: Arredo
  altezzaSala: number
  onScegli: (c: Custodia) => void
  // La pianta del negozio: una voce porta al suo reparto, come «Vai al reparto».
  onVai?: (sezione: string, reparto: string) => void
}) {
  const s = pianta.stanza
  const cz = (s.z0 + s.z1) / 2
  const lunghezza = s.z1 - s.z0
  const testa = pianta.gondole[0]?.z1 ?? 0
  const ingressoX = pianta.corsie[0]?.x ?? 0
  const chi = arredo.proprietario
  return (
    <>
      {/* Sotto l'insegna in fondo: di chi è il negozio, e che spettatore è. */}
      <div
        aria-hidden="true"
        className="flex flex-col items-center font-display"
        style={{ ...piano((s.x0 + s.x1) / 2, altezzaSala - 270, s.z0 + 2, s.x1 - s.x0, 160), backfaceVisibility: 'hidden' }}
      >
        {chi && (
          <p style={{ fontSize: 76, lineHeight: 1, color: NEON_2, textShadow: neon(NEON_2), letterSpacing: '0.08em' }}>di {chi}</p>
        )}
        {arredo.persona && (
          <p className="mt-3 text-zinc-100" style={{ fontSize: 40, lineHeight: 1, letterSpacing: '0.1em', textShadow: neon(NEON_1) }}>
            {arredo.persona.emoji} {arredo.persona.label}
          </p>
        )}
      </div>

      {/* I tubi al neon lungo le pareti di lato, nei due colori del tema. */}
      {[s.x0 + 2, s.x1 - 2].map((x, i) =>
        [
          { h: 470, c: NEON_1 },
          { h: 455, c: NEON_2 },
        ].map((t) => (
          <div
            key={`${i}-${t.h}`}
            aria-hidden="true"
            style={{ ...piano(x, t.h, cz, lunghezza, 5, { y: i === 0 ? 90 : -90 }), background: t.c, boxShadow: neon(t.c), borderRadius: 3 }}
          />
        )),
      )}

      {/* All'ingresso: il tappeto rosso col benvenuto, o per chi vive di
          brividi un cerchio esoterico disegnato sul pavimento. */}
      {arredo.tema.tappeto === 'sigillo' ? (
        <div
          aria-hidden="true"
          className="flex flex-col items-center justify-center"
          style={{ ...piano(ingressoX, 1, testa + 400, 260, 260, { x: 90 }) }}
        >
          <Sigillo />
          <p className="absolute bottom-0 translate-y-full whitespace-nowrap text-center font-display text-red-300" style={{ fontSize: 40, letterSpacing: '0.1em', textShadow: neon('rgb(220 38 38)') }}>
            {chi ? `Benvenuto, ${chi}` : 'Benvenuto'}
          </p>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="flex flex-col items-center justify-end pb-24"
          style={{
            ...piano(ingressoX, 1, (s.z1 - 30 + testa + 60) / 2, 260, s.z1 - 30 - (testa + 60), { x: 90 }),
            background: 'linear-gradient(90deg, #7f1d1d 0 10px, #b91c1c 10px calc(100% - 10px), #7f1d1d calc(100% - 10px))',
            boxShadow: '0 0 30px rgba(0,0,0,0.6)',
          }}
        >
          <p className="text-center font-display text-yellow-200/90" style={{ fontSize: 44, lineHeight: 1.05, letterSpacing: '0.08em' }}>
            {chi ? `Benvenuto, ${chi}` : 'Benvenuto'}
          </p>
        </div>
      )}

      {/* Gli oggetti del tema: sopra le gondole, negli angoli, appesi. */}
      {(pianta.decori ?? []).map((d, i) => (
        <Decoro key={i} decoro={d} arredo={arredo} />
      ))}

      {/* I quadri: i film preferiti, incorniciati, con la targhetta. */}
      {(pianta.quadri ?? []).map((posto, i) => {
        const q = arredo.quadri[i]
        if (!q) return null
        const l = posto.grande ? 170 : 124
        const a = (l * 3) / 2
        return (
          <figure
            key={i}
            aria-hidden="true"
            className="flex flex-col items-center"
            style={{
              // Sulle pareti di lato si gira verso la sala; su quelle di fronte
              // guarda lungo z (quella dell'ingresso verso il fondo).
              ...(posto.verso === 0
                ? piano(posto.x, posto.altezza, posto.z + (posto.z > 0 ? -3 : 3), l + 24, a + 60, { y: posto.z > 0 ? 180 : 0 })
                : piano(posto.x + posto.verso * 3, posto.altezza, posto.z, l + 24, a + (posto.grande ? 60 : 24), { y: posto.verso * 90 })),
              backfaceVisibility: 'hidden',
            }}
          >
            <img
              src={posterUrl(q.poster, posto.grande ? 'w342' : 'w185') ?? undefined}
              alt=""
              draggable={false}
              className="object-cover"
              style={{ width: l + 24, height: a + 24, border: '12px solid #b8860b', boxShadow: `0 0 0 3px #3f2d0a, 0 0 40px ${NEON_1}` }}
            />
            {posto.grande && (
              <figcaption className="mt-2 max-w-full truncate rounded bg-[#b8860b] px-3 font-display text-[#2a1d05]" style={{ fontSize: 20, lineHeight: '30px' }}>
                {q.titolo}
              </figcaption>
            )}
          </figure>
        )
      })}

      {pianta.espositore && arredo.consigliati.length > 0 && (
        <Espositore
          x={pianta.espositore.x}
          z={pianta.espositore.z}
          titolo={chi ? `I consigliati di ${chi}` : 'I consigliati della cineteca'}
          motto={arredo.persona?.tagline ?? null}
          custodie={arredo.consigliati}
          onScegli={onScegli}
        />
      )}
      {pianta.novita && arredo.novita.length > 0 && (
        <Espositore x={pianta.novita.x} z={pianta.novita.z} titolo="Ultimi arrivi" motto="Appena entrati nella videoteca" custodie={arredo.novita} rosso onScegli={onScegli} />
      )}
      {pianta.tabellone && onVai && <TabelloneNegozio pianta={pianta} onVai={onVai} />}
    </>
  )
}

// L'espositore dei consigliati: un modulo basso girato verso chi entra, col
// cartello scritto a mano e due ripiani di custodie vere, che si prendono come
// quelle degli scaffali.
// Lo stesso per gli ultimi arrivi, col cartello rosso delle novità.
function Espositore({
  x,
  z,
  titolo,
  motto,
  custodie,
  rosso = false,
  onScegli,
}: {
  x: number
  z: number
  titolo: string
  motto: string | null
  custodie: Custodia[]
  rosso?: boolean
  onScegli: (c: Custodia) => void
}) {
  const C = ESPOSITORE.colonne
  const ripiani = Array.from({ length: ESPOSITORE.ripiani }, (_, r) => custodie.slice(r * C, (r + 1) * C))
  const fronte = piano(x, ALTEZZA_ESPOSITORE / 2, z + ESPOSITORE.profondita / 2, u(LARGHEZZA_MODULO), u(ALTEZZA_ESPOSITORE))
  return (
    <>
      <section
        aria-label={titolo}
        className="flex flex-col"
        style={{
          ...fronte,
          transform: `${fronte.transform} scale3d(${1 / NITIDEZZA}, ${1 / NITIDEZZA}, ${1 / NITIDEZZA})`,
          transformStyle: 'preserve-3d',
          backfaceVisibility: 'hidden',
          background: `linear-gradient(#15111c, #2d2638 55%) 0 ${u(ESPOSITORE.insegna)}px / 100% ${u(MISURE.ripiano)}px repeat-y, #1c1724`,
        }}
      >
        {/* Il cartello, come quelli scritti a mano dal commesso. Il titolo
            sta su una riga sola, rimpicciolito se il nome è lungo: andando a
            capo spingeva fuori il motto. */}
        <div
          className={`flex shrink-0 flex-col items-center justify-center gap-1 overflow-hidden px-6 ${rosso ? 'bg-red-700 text-yellow-100' : 'bg-yellow-100 text-zinc-900'}`}
          style={{ height: u(ESPOSITORE.insegna), boxShadow: `inset 0 -${u(4)}px 0 ${rosso ? '#facc15' : 'rgb(var(--colour-curtain))'}` }}
        >
          <h2 className="whitespace-nowrap font-display" style={{ fontSize: u(Math.min(30, 640 / Math.max(titolo.length, 1))), lineHeight: 1, letterSpacing: '0.03em' }}>
            <span className={rosso ? 'text-yellow-300' : 'text-curtain'}>★</span> {titolo} <span className={rosso ? 'text-yellow-300' : 'text-curtain'}>★</span>
          </h2>
          {motto && (
            <p className={`max-w-full truncate italic ${rosso ? 'text-yellow-100/90' : 'text-zinc-700'}`} style={{ fontSize: u(12), lineHeight: 1.2 }}>
              {motto}
            </p>
          )}
        </div>
        {ripiani.map((fila, r) => (
          <Ripiano key={r} fila={fila} onScegli={onScegli} />
        ))}
        {/* Il piede, col colore del tema. */}
        <div aria-hidden="true" className="shrink-0" style={{ height: u(ESPOSITORE.piede), background: 'linear-gradient(rgb(var(--colour-curtain-dark)), rgb(var(--colour-curtain)))' }} />
      </section>
      {/* Il retro e i fianchi: da dietro non si vede attraverso. */}
      <div aria-hidden="true" style={{ ...piano(x, ALTEZZA_ESPOSITORE / 2, z - ESPOSITORE.profondita / 2, LARGHEZZA_MODULO, ALTEZZA_ESPOSITORE, { y: 180 }), backfaceVisibility: 'hidden', background: 'rgb(var(--colour-curtain-dark))' }} />
      {[-1, 1].map((lato) => (
        <div
          key={lato}
          aria-hidden="true"
          style={{ ...piano(x + (lato * LARGHEZZA_MODULO) / 2, ALTEZZA_ESPOSITORE / 2, z, ESPOSITORE.profondita, ALTEZZA_ESPOSITORE, { y: lato * 90 }), backfaceVisibility: 'hidden', background: 'rgb(var(--colour-curtain-dark))' }}
        />
      ))}
    </>
  )
}

// Un oggetto in 3D fatto di due piani incrociati con la stessa figura: da
// qualunque parte lo si guardi ha corpo, senza doverlo girare verso chi
// guarda a ogni passo.
function Incrociato({ x, altezza, z, dimensione, children, className = '' }: { x: number; altezza: number; z: number; dimensione: number; children: ReactNode; className?: string }) {
  return (
    <>
      {[0, 90].map((y) => (
        <div
          key={y}
          aria-hidden="true"
          className={`flex items-end justify-center ${className}`}
          style={{ ...piano(x, altezza + dimensione / 2, z, dimensione, dimensione, { y }), fontSize: dimensione * 0.8, lineHeight: 1 }}
        >
          {children}
        </div>
      ))}
    </>
  )
}

function Decoro({ decoro: d, arredo }: { decoro: DecoroSala; arredo: Arredo }) {
  const tema = arredo.tema
  if (d.tipo === 'candele') return <Candele x={d.x} z={d.z} altezza={d.altezza} />
  if (d.tipo === 'ragnatela')
    return (
      <div aria-hidden="true" className="flex items-start justify-start opacity-80" style={{ ...piano(d.x, d.altezza, d.z, d.dimensione, d.dimensione, { y: d.giro ?? 0 }), fontSize: d.dimensione }}>
        🕸️
      </div>
    )
  const figura = d.tipo === 'pianta' ? tema.pianta : d.tipo === 'appeso' ? tema.appesi[d.indice % tema.appesi.length] : tema.oggetti[d.indice % tema.oggetti.length]
  return (
    <Incrociato x={d.x} altezza={d.altezza} z={d.z} dimensione={d.dimensione} className={d.tipo === 'appeso' ? 'negozio-dondola' : ''}>
      {figura}
    </Incrociato>
  )
}

// Tre candele di altezze diverse, con la fiamma che trema e la luce calda
// intorno. Fatte di piani incrociati come gli oggetti.
function Candele({ x, z, altezza }: { x: number; z: number; altezza: number }) {
  return (
    <>
      {[
        { dx: -14, h: 46 },
        { dx: 0, h: 62 },
        { dx: 14, h: 38 },
      ].map((c) =>
        [0, 90].map((y) => (
          <div
            key={`${c.dx}-${y}`}
            aria-hidden="true"
            className="flex flex-col items-center justify-end"
            style={{ ...piano(x + (y === 0 ? c.dx : 0), altezza + (c.h + 24) / 2, z + (y === 90 ? c.dx : 0), 14, c.h + 24, { y }) }}
          >
            <span
              className="negozio-fiamma block rounded-[50%_50%_45%_45%]"
              style={{ width: 8, height: 16, background: 'radial-gradient(circle at 50% 70%, #fff7c2, #fbbf24 45%, #f97316 75%, transparent)', boxShadow: '0 0 12px 4px rgba(251,191,36,0.6), 0 0 40px 12px rgba(249,115,22,0.25)' }}
            />
            <span className="block w-px bg-zinc-800" style={{ height: 4 }} />
            <span className="block rounded-t-sm" style={{ width: 12, height: c.h, background: 'linear-gradient(90deg, #d6d3c4, #f5f0e1 45%, #c9c3ad)' }} />
          </div>
        )),
      )}
    </>
  )
}

// Il cerchio esoterico all'ingresso: due cerchi, la stella a cinque punte e
// le rune lungo il bordo, rosso che brilla sul pavimento scuro.
function Sigillo() {
  const punte = Array.from({ length: 5 }, (_, i) => {
    const a = (-90 + i * 144) * (Math.PI / 180)
    return `${180 + 150 * Math.cos(a)},${180 + 150 * Math.sin(a)}`
  }).join(' ')
  return (
    <svg viewBox="0 0 360 360" width="260" height="260" style={{ filter: 'drop-shadow(0 0 8px rgb(220 38 38)) drop-shadow(0 0 24px rgb(127 29 29))' }}>
      <circle cx="180" cy="180" r="172" fill="rgba(24,4,8,0.85)" stroke="#dc2626" strokeWidth="4" />
      <circle cx="180" cy="180" r="152" fill="none" stroke="#dc2626" strokeWidth="2" />
      <polygon points={punte} fill="none" stroke="#ef4444" strokeWidth="4" strokeLinejoin="round" />
      <path id="bordo-sigillo" d="M 180,180 m -162,0 a 162,162 0 1,1 324,0 a 162,162 0 1,1 -324,0" fill="none" />
      <text fill="#f87171" fontSize="14" letterSpacing="6">
        <textPath href="#bordo-sigillo">ᚠᚢᚦᚨᚱᚲ ✦ ᚷᚹᚺᚾᛁᛃ ✦ ᛇᛈᛉᛊᛏᛒ ✦ ᛖᛗᛚᛜᛞᛟ ✦ ᚠᚢᚦᚨᚱᚲ ✦ ᚷᚹᚺᚾᛁ</textPath>
      </text>
    </svg>
  )
}
