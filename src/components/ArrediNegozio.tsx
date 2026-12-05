import { posterUrl } from '../lib/tmdb'
import { ALTEZZA_ESPOSITORE, ESPOSITORE, LARGHEZZA_MODULO, MISURE, type Custodia, type Pianta } from '../lib/negozio'
import type { Arredo } from '../lib/negozioArredo'
import { NITIDEZZA, piano, u } from './salaNegozio'
import { arredo3D } from '../lib/moduliInVista'
import { Ripiano } from './ScaffaleNegozio'
import TabelloneNegozio from './TabelloneNegozio'

// L'arredamento del negozio: ciò che lo fa sembrare di qualcuno. L'insegna
// col nome del proprietario e il suo profilo cinefilo, l'espositore dei suoi
// consigliati all'ingresso, i suoi film preferiti incorniciati alle pareti, il
// tappeto di benvenuto e i neon nel colore del suo tema (quello del Profilo,
// che arriva con --colour-projector e --colour-curtain). Cosa mettere lo
// decide negozioArredo.ts; dove, arredaSala.

const NEON_TEMA: [string, string] = ['rgb(var(--colour-projector))', 'rgb(var(--colour-curtain-light))']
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
  // In stagione i neon prendono i colori della festa (vedi stagioneCineteca).
  const [NEON_1, NEON_2] = arredo.stagione?.neon ?? NEON_TEMA
  return (
    <>
      {/* Sotto l'insegna in fondo: di chi è il negozio, e che spettatore è. */}
      <div
        aria-hidden="true"
        {...arredo3D((s.x0 + s.x1) / 2, s.z0, (s.x1 - s.x0) / 2)}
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
          {...arredo3D(ingressoX, testa + 400, 200)}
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
          {...arredo3D(ingressoX, (s.z1 - 30 + testa + 60) / 2, (s.z1 - 30 - (testa + 60)) / 2)}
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

      {/* I quadri: i film preferiti, incorniciati. Senza targhetta: la
          locandina dice già il titolo, e scritto sotto si ripeteva tagliato. */}
      {(pianta.quadri ?? []).map((posto, i) => {
        const q = arredo.quadri[i]
        if (!q) return null
        const l = posto.grande ? 170 : 124
        const a = (l * 3) / 2
        return (
          <figure
            key={i}
            aria-hidden="true"
            {...arredo3D(posto.x, posto.z, l)}
            className="flex flex-col items-center"
            style={{
              // Sulle pareti di lato si gira verso la sala; su quelle di fronte
              // guarda lungo z (quella dell'ingresso verso il fondo).
              ...(posto.verso === 0
                ? piano(posto.x, posto.altezza, posto.z + (posto.z > 0 ? -3 : 3), l + 24, a + 24, { y: posto.z > 0 ? 180 : 0 })
                : piano(posto.x + posto.verso * 3, posto.altezza, posto.z, l + 24, a + 24, { y: posto.verso * 90 })),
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
          </figure>
        )
      })}

      {pianta.continua && arredo.inCorso.length > 0 && (
        <Espositore x={pianta.continua.x} z={pianta.continua.z} titolo="Continua a guardare" motto="Da dove l’avevi lasciato" custodie={arredo.inCorso} onScegli={onScegli} />
      )}
      {pianta.espositore && arredo.consigliati.length > 0 && (
        <Espositore
          x={pianta.espositore.x}
          z={pianta.espositore.z}
          titolo={arredo.stagione?.titolo ?? (chi ? `I consigliati di ${chi}` : 'I consigliati della cineteca')}
          motto={arredo.stagione?.motto ?? arredo.persona?.tagline ?? null}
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
    // Un gruppo solo, che si spegne tutto insieme quando non si vede.
    <div {...arredo3D(x, z, LARGHEZZA_MODULO / 2)} style={{ transformStyle: 'preserve-3d' }}>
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
    </div>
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
