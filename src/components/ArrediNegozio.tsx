import { posterUrl } from '../lib/tmdb'
import { ALTEZZA_ESPOSITORE, ESPOSITORE, LARGHEZZA_MODULO, MISURE, type Custodia, type Pianta } from '../lib/negozio'
import type { Arredo } from '../lib/negozioArredo'
import { NITIDEZZA, piano, u } from './salaNegozio'
import { Ripiano } from './ScaffaleNegozio'

// L'arredamento del negozio: ciò che lo fa sembrare di qualcuno. L'insegna
// col nome del proprietario e il suo profilo cinefilo, l'espositore dei suoi
// consigliati all'ingresso, i suoi film preferiti incorniciati alle pareti, il
// tappeto di benvenuto e i neon nel colore del suo tema (quello del Profilo,
// che arriva con --colour-projector e --colour-curtain). Cosa mettere lo
// decide negozioArredo.ts; dove, arredaSala.

const NEON_1 = 'rgb(var(--colour-projector))'
const NEON_2 = 'rgb(var(--colour-curtain-light))'
const neon = (colore: string) => `0 0 6px ${colore}, 0 0 18px ${colore}, 0 0 42px ${colore}`

export default function ArrediNegozio({ pianta, arredo, altezzaSala, onScegli }: { pianta: Pianta; arredo: Arredo; altezzaSala: number; onScegli: (c: Custodia) => void }) {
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
        style={{ ...piano((s.x0 + s.x1) / 2, altezzaSala - 330, s.z0 + 2, s.x1 - s.x0, 160), backfaceVisibility: 'hidden' }}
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

      {/* Il tappeto rosso, dalla porta alla prima corsia, col benvenuto. */}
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
            style={{ ...piano(posto.x + posto.verso * 3, posto.altezza, posto.z, l + 24, a + (posto.grande ? 60 : 24), { y: posto.verso * 90 }), backfaceVisibility: 'hidden' }}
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

      {pianta.espositore && arredo.consigliati.length > 0 && <Espositore x={pianta.espositore.x} z={pianta.espositore.z} arredo={arredo} onScegli={onScegli} />}
    </>
  )
}

// L'espositore dei consigliati: un modulo basso girato verso chi entra, col
// cartello scritto a mano e due ripiani di custodie vere, che si prendono come
// quelle degli scaffali.
function Espositore({ x, z, arredo, onScegli }: { x: number; z: number; arredo: Arredo; onScegli: (c: Custodia) => void }) {
  const C = ESPOSITORE.colonne
  const ripiani = Array.from({ length: ESPOSITORE.ripiani }, (_, r) => arredo.consigliati.slice(r * C, (r + 1) * C))
  const fronte = piano(x, ALTEZZA_ESPOSITORE / 2, z + ESPOSITORE.profondita / 2, u(LARGHEZZA_MODULO), u(ALTEZZA_ESPOSITORE))
  const titolo = arredo.proprietario ? `I consigliati di ${arredo.proprietario}` : 'I consigliati del negozio'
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
        {/* Il cartello, come quelli scritti a mano dal commesso. */}
        <div
          className="flex shrink-0 flex-col items-center justify-center bg-yellow-100 text-zinc-900"
          style={{ height: u(ESPOSITORE.insegna), boxShadow: `inset 0 -${u(4)}px 0 rgb(var(--colour-curtain))` }}
        >
          <h2 className="font-display" style={{ fontSize: u(30), lineHeight: 1, letterSpacing: '0.04em' }}>
            ★ {titolo} ★
          </h2>
          {arredo.persona && (
            <p className="italic text-zinc-700" style={{ fontSize: u(11), lineHeight: 1.3 }}>
              {arredo.persona.tagline}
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
