import { memo } from 'react'
import { CINEMA, type Fase, type SalaCinemaPianta } from '../lib/salaCinema'
import { piano, pianoLieve } from './salaNegozio'
import { arredo3D } from '../lib/moduliInVista'

// La sala cinema dietro la parete di fondo della cineteca, in 3D col CSS come
// il resto: lo schermo con le tende di velluto, il lettore DVD sotto, le file
// di poltrone, le applique alle pareti, la cabina del proiettore. Durante la proiezione le
// applique si spengono, le tende si aprono e sullo schermo scorre il conto
// alla rovescia della pellicola. Cosa succede e quando lo decide il copione
// (salaCinema.ts); qui si mette in scena.

const VELLUTO = 'repeating-linear-gradient(90deg, #5b0a12 0 18px, #8b1220 18px 34px, #6e0d17 34px 46px)'
const PARETE = 'linear-gradient(#140b12, #1d1018 60%, #120a10)'

export default memo(function SalaCinema({
  cinema: c,
  altezza,
  fase,
  titolo,
  numero,
  copertina = null,
}: {
  cinema: SalaCinemaPianta
  altezza: number
  // La fase della proiezione in corso, o null se la sala è a riposo.
  fase: Fase | null
  titolo: string | null
  // Il numero del conto alla rovescia sullo schermo (3, 2, 1), o null.
  numero: number | null
  // La locandina del film, per l'etichetta del disco.
  copertina?: string | null
}) {
  const s = c.stanza
  const larghezza = s.x1 - s.x0
  const profondita = s.z1 - s.z0
  const cx = (s.x0 + s.x1) / 2
  const cz = (s.z0 + s.z1) / 2
  const sc = c.schermo
  const aperte = fase === 'tende' || fase === 'conto' || fase === 'schermo'
  const luciBasse = fase !== null && fase !== 'buio'
  const proietta = aperte
  const metà = sc.larghezza / 2 + 40
  return (
    // Dietro la parete di fondo: dalla cineteca si vede solo dalla porta, e
    // lontana o alle spalle si spegne come gli arredi (vedi arredoInVista).
    <div aria-hidden="true" data-sala-cinema="" {...arredo3D(cx, cz, Math.hypot(larghezza, profondita) / 2)} style={{ transformStyle: 'preserve-3d' }}>
      {/* La moquette, il soffitto e le pareti. */}
      <div
        style={{
          // La moquette e il soffitto hanno puntini piccoli: ridotti a metà, non a un quarto.
          ...pianoLieve(cx, 0, cz, larghezza, profondita, { x: 90 }, 2),
          background: 'radial-gradient(circle at 50% 50%, #3a0a12 0 1.5px, transparent 2px) 0 0 / 20px 20px, linear-gradient(#2a070d, #1a0408)',
        }}
      />
      <div style={{ ...pianoLieve(cx, altezza, cz, larghezza, profondita, { x: -90 }, 2), background: 'radial-gradient(circle, rgba(255,240,200,0.55) 0 0.75px, transparent 1.25px) 0 0 / 45px 45px, #07050a' }} />
      <div style={{ ...pianoLieve(s.x0, altezza / 2, cz, profondita, altezza, { y: 90 }), background: PARETE }} />
      <div style={{ ...pianoLieve(s.x1, altezza / 2, cz, profondita, altezza, { y: -90 }), background: PARETE }} />
      <div style={{ ...pianoLieve(cx, altezza / 2, s.z0, larghezza, altezza), background: PARETE }} />
      {/* La parete della porta, vista da dentro: tre pezzi intorno al varco. */}
      {[
        { x: (s.x0 + c.porta.x0) / 2, l: c.porta.x0 - s.x0, y: altezza / 2, h: altezza },
        { x: (c.porta.x1 + s.x1) / 2, l: s.x1 - c.porta.x1, y: altezza / 2, h: altezza },
        { x: cx, l: c.porta.x1 - c.porta.x0, y: (altezza + CINEMA.altezzaPorta) / 2, h: altezza - CINEMA.altezzaPorta },
      ].map((p, i) => (
        <div key={i} style={{ ...pianoLieve(p.x, p.y, s.z1 - 1, p.l, p.h, { y: 180 }), backfaceVisibility: 'hidden', background: PARETE }} />
      ))}
      {/* «Uscita», sopra la porta, come in ogni sala. */}
      <div
        className="flex items-center justify-center rounded bg-emerald-700 font-display text-white"
        style={{ ...piano(cx, CINEMA.altezzaPorta + 30, s.z1 - 3, 120, 36, { y: 180 }), backfaceVisibility: 'hidden', fontSize: 24, letterSpacing: '0.15em', boxShadow: '0 0 18px rgba(16,185,129,0.7)' }}
      >
        Uscita
      </div>

      {/* Le applique lungo le pareti: si spengono quando comincia il film. */}
      {[s.x0 + 2, s.x1 - 2].flatMap((x, lato) =>
        Array.from({ length: Math.floor(profondita / 300) }, (_, i) => {
          const z = s.z0 + 200 + i * 300
          return (
            <div
              key={`${lato}-${i}`}
              className="rounded-t-full transition-[opacity,box-shadow] duration-700"
              style={{
                ...piano(x, 300, z, 40, 60, { y: lato === 0 ? 90 : -90 }),
                background: 'linear-gradient(#ffd98a, #b8771f)',
                opacity: luciBasse ? 0.25 : 1,
                boxShadow: luciBasse ? 'none' : '0 0 40px 18px rgba(255,190,90,0.45)',
              }}
            />
          )
        }),
      )}

      {/* Il cartellone sopra lo schermo: cosa c'è in programma. */}
      <div
        className="flex flex-col items-center justify-center rounded-md border-4 border-amber-300/80 bg-black/90 font-display text-amber-200"
        style={{ ...piano(sc.x, sc.y + sc.altezza / 2 + 115, sc.z + 3, 560, 70), boxShadow: '0 0 30px rgba(251,191,36,0.35)', lineHeight: 1 }}
      >
        <span style={{ fontSize: 18, letterSpacing: '0.3em' }}>{titolo ? 'Stasera in sala' : 'Sala 1'}</span>
        {titolo && (
          <span className="max-w-full truncate px-4" style={{ fontSize: 30, letterSpacing: '0.08em' }}>
            {titolo}
          </span>
        )}
      </div>

      {/* Lo schermo. Durante il conto alla rovescia, la coda della pellicola. */}
      <div
        data-schermo=""
        className="flex items-center justify-center overflow-hidden"
        style={{
          ...piano(sc.x, sc.y, sc.z + 2, sc.larghezza, sc.altezza),
          background: numero !== null ? 'radial-gradient(circle, #d6d3cb 0 30%, #8f8b82 70%, #3b3934)' : proietta ? '#f2efe6' : '#cfccc4',
          boxShadow: proietta ? '0 0 120px 30px rgba(255,250,235,0.25)' : 'none',
          transition: 'background 0.4s, box-shadow 0.6s',
        }}
      >
        {numero !== null && <ContoAllaRovescia numero={numero} />}
      </div>
      {/* Le tende: si aprono verso i lati. */}
      {[-1, 1].map((lato) => {
        const chiusa = sc.x + (lato * metà) / 2
        const aperta = sc.x + lato * (metà + metà / 2)
        return (
          <div
            key={lato}
            data-tenda={aperte ? 'aperta' : 'chiusa'}
            style={{
              ...piano(aperte ? aperta : chiusa, sc.y + 20, sc.z + 8, metà, sc.altezza + 120),
              background: `${VELLUTO}, #6e0d17`,
              boxShadow: 'inset 0 -30px 40px rgba(0,0,0,0.5)',
              transition: 'transform 1.2s cubic-bezier(0.6, 0, 0.3, 1)',
            }}
          />
        )
      })}
      {/* La mantovana sopra le tende. */}
      <div style={{ ...piano(sc.x, sc.y + sc.altezza / 2 + 20, sc.z + 12, sc.larghezza + 260, 50), background: `${VELLUTO}`, boxShadow: '0 10px 20px rgba(0,0,0,0.6)' }} />

      {/* Le poltrone, una fila per blocco: lo schienale e la seduta disegnati
          per tutto il blocco con un motivo che si ripete. Un piano per
          poltrona erano sessantaquattro piani da muovere a ogni passo. */}
      {c.arredi.map((b, i) => {
        const x = (b.x0 + b.x1) / 2
        const z = (b.z0 + b.z1) / 2
        const largo = b.x1 - b.x0
        const motivo = (colore: string) => `repeating-linear-gradient(90deg, ${colore} 0 ${CINEMA.poltrona - 6}px, transparent ${CINEMA.poltrona - 6}px ${CINEMA.poltrona}px)`
        return (
          <div key={i} data-fila="" style={{ transformStyle: 'preserve-3d' }}>
            <div style={{ ...piano(x + 3, 60, z + 28, largo, 100), background: `${motivo('#8d1424')}`, borderRadius: '14px 14px 0 0' }} />
            <div style={{ ...piano(x + 3, 42, z, largo, 56, { x: 90 }), background: `${motivo('#5e0a15')}` }} />
          </div>
        )
      })}

      <LettoreDvd lettore={c.lettore} fase={fase} copertina={copertina} />

      {/* La cabina del proiettore: la finestrella si accende quando proietta. */}
      <div
        className="flex items-center justify-center rounded-sm border-4 border-zinc-700 transition-[background,box-shadow] duration-500"
        style={{
          ...piano(c.proiettore.x, c.proiettore.y, c.proiettore.z - 2, 90, 60, { y: 180 }),
          backfaceVisibility: 'hidden',
          background: proietta ? '#fff8dc' : '#1b1b20',
          boxShadow: proietta ? '0 0 60px 20px rgba(255,248,220,0.6)' : 'none',
          fontSize: 34,
        }}
      >
        📽️
      </div>
    </div>
  )
})

// Il lettore DVD sul mobiletto sotto lo schermo: un apparecchio con i fianchi,
// il cassetto col suo frontalino (da chiuso combacia col frontale), il display
// e la spia. Nella fase «disco» il cassetto esce, il disco arriva da davanti
// come posato da una mano e ci si adagia con la sua ombra, il cassetto rientra
// e la spia diventa verde. L'etichetta del disco è la locandina del film. Il
// movimento è nelle animazioni CSS (index.css), lunghe quanto la fase.
const LETTORE = { largo: 240, alto: 40, profondo: 120 }
const CASSETTO = { largo: 150, profondo: 110, dx: -30, dy: 4 }

function LettoreDvd({ lettore: l, fase, copertina }: { lettore: SalaCinemaPianta['lettore']; fase: Fase | null; copertina: string | null }) {
  const carica = fase === 'disco'
  const acceso = fase === 'tende' || fase === 'conto' || fase === 'schermo'
  const { largo, alto, profondo } = LETTORE
  const sotto = l.y - alto / 2
  const fianco = { background: 'linear-gradient(#2c2c33, #17171c)' }
  // Il cassetto chiuso: dentro il lettore, col frontalino appena davanti al frontale.
  const zCassetto = l.z + profondo / 2 + 1 - CASSETTO.profondo / 2
  return (
    <div data-lettore-dvd={carica ? 'carica' : acceso ? 'acceso' : 'spento'} style={{ transformStyle: 'preserve-3d' }}>
      {/* Il mobiletto. */}
      <div style={{ ...piano(l.x, sotto / 2, l.z + 64, 320, sotto), background: 'linear-gradient(#3a2419, #1f130d)', borderRadius: 3 }} />
      <div style={{ ...piano(l.x, sotto, l.z, 320, 128, { x: 90 }), background: 'linear-gradient(#4a2e20, #2e1c13)' }} />
      {/* Il corpo: coperchio, fianchi e frontale. */}
      <div style={{ ...piano(l.x, l.y + alto / 2, l.z, largo, profondo, { x: 90 }), background: 'linear-gradient(90deg, #232329, #34343c 50%, #232329)' }} />
      <div style={{ ...piano(l.x - largo / 2, l.y, l.z, profondo, alto, { y: -90 }), ...fianco }} />
      <div style={{ ...piano(l.x + largo / 2, l.y, l.z, profondo, alto, { y: 90 }), ...fianco }} />
      <div className="relative" style={{ ...piano(l.x, l.y, l.z + profondo / 2, largo, alto), background: 'linear-gradient(#3b3b44, #1c1c22)', borderRadius: 4, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)' }}>
        <span className="absolute left-2 top-1.5 font-display text-zinc-400" style={{ fontSize: 9, letterSpacing: '0.2em' }}>
          DVD
        </span>
        <span className="absolute bottom-1.5 left-2.5 h-2.5 w-2.5 rounded-full border border-zinc-500 bg-zinc-800" />
        <span className="absolute right-12 top-2 rounded-sm bg-black px-1 font-mono text-cyan-300" style={{ fontSize: 9, textShadow: '0 0 4px rgba(103,232,249,0.8)' }}>
          {carica ? 'LOAD' : acceso ? '▶ 0:00' : '--:--'}
        </span>
        <span className="absolute bottom-2 right-12 flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 w-3 rounded-sm bg-zinc-600" />
          ))}
        </span>
        <span
          className={`absolute right-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full ${carica ? 'cinema-spia' : ''}`}
          style={{ background: acceso ? '#22c55e' : '#7f1d1d', boxShadow: acceso ? '0 0 8px 2px rgba(34,197,94,0.8)' : 'none' }}
        />
      </div>
      {/* Il cassetto, sempre lì: da chiuso se ne vede solo il frontalino. */}
      <div style={{ position: 'absolute', left: 0, top: 0, transform: `translate3d(${l.x + CASSETTO.dx}px, ${-(l.y + CASSETTO.dy)}px, ${zCassetto}px)`, transformStyle: 'preserve-3d' }}>
        <div
          className={carica ? 'cinema-cassetto' : undefined}
          style={{
            position: 'absolute',
            left: -CASSETTO.largo / 2,
            top: -CASSETTO.profondo / 2,
            width: CASSETTO.largo,
            height: CASSETTO.profondo,
            transform: 'rotateX(90deg)',
            transformStyle: 'preserve-3d',
            background: 'radial-gradient(circle at 50% 48%, #09090c 0 30%, #26262c 31% 33%, #141418 34%)',
          }}
        >
          {/* Il frontalino: pende dal bordo davanti, verso chi guarda. */}
          <div style={{ position: 'absolute', left: 0, top: '100%', width: '100%', height: 14, transformOrigin: 'top', transform: 'rotateX(-90deg)', background: 'linear-gradient(#34343c, #1e1e24)', borderRadius: '0 0 3px 3px', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.6)' }} />
          {carica && (
            <>
              <div className="cinema-ombra rounded-full" style={{ position: 'absolute', left: 27, top: 4, width: 96, height: 96, background: 'radial-gradient(circle, rgba(0,0,0,0.7), transparent 70%)', transform: 'translateZ(1px)' }} />
              <div
                data-disco=""
                className="cinema-disco overflow-hidden rounded-full"
                style={{
                  position: 'absolute',
                  left: 27,
                  top: 4,
                  width: 96,
                  height: 96,
                  // Il bordo argentato coi riflessi dell'iride.
                  background: 'conic-gradient(from 30deg, #e0e7ff, #fbcfe8, #bae6fd, #fef9c3, #e9d5ff, #e0e7ff)',
                  boxShadow: '0 0 6px rgba(255,255,255,0.35)',
                }}
              >
                {/* L'etichetta: la locandina del film. */}
                {copertina && <img src={copertina} alt="" className="absolute left-[6%] top-[6%] h-[88%] w-[88%] rounded-full object-cover" />}
                {/* Il foro e l'anello di plastica trasparente intorno. */}
                <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, #09090c 0 7%, #e4e4e7 7.5% 15%, transparent 15.5%)' }} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// La coda di una pellicola: il mirino, il settore che gira e il numero.
function ContoAllaRovescia({ numero }: { numero: number }) {
  return (
    <div className="relative flex h-[85%] aspect-square items-center justify-center rounded-full border-[6px] border-zinc-900/80">
      <div className="absolute inset-[12%] rounded-full border-4 border-zinc-900/70" />
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-zinc-900/60" />
      <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-zinc-900/60" />
      <div key={numero} className="cinema-settore absolute inset-0 rounded-full" />
      <span data-conto="" className="relative font-display text-zinc-900" style={{ fontSize: 260, lineHeight: 1 }}>
        {numero}
      </span>
    </div>
  )
}
