import { useEffect, useMemo, useState } from 'react'
import { Locandina } from './GrigliaVideoteca'
import { backdropUrl } from '../lib/tmdb'
import { useRetroCustodia } from '../lib/useRetroCustodia'
import { arredoPer } from '../lib/negozioArredo'
import { chiaviViste, consiglia, pesiGeneri } from '../lib/commesso'
import FilaScorrevole from './FilaScorrevole'
import { usePersistedState } from '../lib/usePersistedState'
import { CHIAVE_TOLTI, senzaTolti, togli, type Tolti } from '../lib/continuaAGuardare'
import { listAll } from '../lib/userTitles'
import { logFailure } from '../lib/logFailure'
import type { VoceGriglia } from '../lib/grigliaVideoteca'
import type { Custodia } from '../lib/negozio'
import type { UserTitle } from '../lib/types'

// La vetrina in cima alla videoteca, come la prima pagina di un servizio di
// streaming: ciò che stavi guardando, grande, col suo fotogramma (lo stesso
// del retro della custodia) e «▶ Riprendi»; sotto, file che scorrono: ciò
// che è in corso, gli ultimi arrivi (gli espositori della Cineteca) e ciò
// che il commesso consiglia. Qui una locandina fa partire subito il suo disco.
// Le file scorrono con le frecce ai lati, non con una barra sotto; da
// «Continua a guardare» un titolo si toglie (✕) o, se è un film, si segna
// visto (✓), come sulle piattaforme di streaming.

const PER_FILA = 12

export default function VetrinaVideoteca({
  custodie,
  userId,
  nomiGeneri,
  vocePer,
  onGuarda,
  onSegnaVisto,
}: {
  custodie: Custodia[]
  userId: string | null
  nomiGeneri: Map<number, string>
  vocePer: (c: Custodia) => VoceGriglia
  onGuarda: (c: Custodia) => void
  // Un film (o il disco a metà di un cofanetto) lasciato lì, ma finito altrove.
  onSegnaVisto?: (c: Custodia) => void
}) {
  const [tolti, setTolti] = usePersistedState<Tolti>(CHIAVE_TOLTI, {})
  const visibili = useMemo(() => senzaTolti(custodie, tolti), [custodie, tolti])
  // I gusti stanno nell'archivio: preferiti e voti.
  const [titoli, setTitoli] = useState<UserTitle[]>([])
  useEffect(() => {
    if (!userId) return
    listAll(userId).then(setTitoli, logFailure('Vetrina della videoteca: archivio per i gusti'))
  }, [userId])
  const { inCorso, novita } = useMemo(() => arredoPer({ custodie: visibili, titoli, nickname: null }), [visibili, titoli])
  const consigliati = useMemo(() => {
    const giorno = new Date().toISOString().slice(0, 10)
    // Né ciò che è in corso (ha la sua fila) né ciò che se ne è tolto.
    return consiglia(
      custodie.filter((c) => c.inCorso === undefined && tolti[c.id] === undefined),
      { minuti: null, umore: null },
      pesiGeneri(titoli),
      { nomiGeneri, giorno, viste: chiaviViste(titoli) },
    )
      .slice(0, PER_FILA)
      .map((p) => p.custodia)
  }, [custodie, titoli, nomiGeneri, tolti])

  const inPrimoPiano = inCorso[0] ?? consigliati[0] ?? null
  const file: { titolo: string; custodie: Custodia[] }[] = [
    { titolo: 'Continua a guardare', custodie: inCorso.filter((c) => c !== inPrimoPiano) },
    { titolo: 'Aggiunti di recente', custodie: novita },
    { titolo: 'Il commesso consiglia', custodie: consigliati.filter((c) => c !== inPrimoPiano) },
  ].filter((f) => f.custodie.length > 0)
  if (!inPrimoPiano && file.length === 0) return null

  return (
    <div className="mb-8 space-y-6">
      {inPrimoPiano && (
        <PrimoPiano custodia={inPrimoPiano} inCorso={inCorso[0] === inPrimoPiano} onGuarda={onGuarda} onTogli={inCorso[0] === inPrimoPiano ? () => setTolti((t) => togli(t, inPrimoPiano)) : undefined} />
      )}
      {file.map((f) => (
        <section key={f.titolo} aria-label={f.titolo}>
          <h2 className="mb-2 font-display text-xl tracking-wide text-zinc-100">{f.titolo}</h2>
          {/* La chiave è l'ordine della fila: quando cambia (i gusti dall'archivio
              arrivano dopo e riordinano i consigli) la fila riparte dalla prima
              locandina. Senza, il browser seguiva la locandina agganciata fino al
              suo posto nuovo, e sul telefono la fila si apriva già scorsa a metà. */}
          <FilaScorrevole key={f.custodie.map((c) => c.id).join('|')} etichetta={f.titolo}>
            {f.custodie.map((c) => (
              // La larghezza sta qui, sull'elemento della fila: sul pulsante la fila lo schiacciava.
              <li key={c.id} className="group/carta relative w-36 shrink-0 snap-start sm:w-40">
                <Locandina voce={vocePer(c)} onApri={onGuarda} parteSubito />
                {f.titolo === 'Continua a guardare' && (
                  <AzioniInCorso custodia={c} onTogli={() => setTolti((t) => togli(t, c))} onSegnaVisto={onSegnaVisto && c.tipo !== 'serie' ? () => onSegnaVisto(c) : undefined} />
                )}
              </li>
            ))}
          </FilaScorrevole>
        </section>
      ))}
    </div>
  )
}

// Sopra la locandina di un titolo in corso, nell'angolo: ✓ visto (un film) e
// ✕ togli dalla fila. Compaiono passandoci sopra; dove non c'è il mouse ci
// sono sempre, se no col dito non si troverebbero.
function AzioniInCorso({ custodia: c, onTogli, onSegnaVisto }: { custodia: Custodia; onTogli: () => void; onSegnaVisto?: () => void }) {
  const tondo =
    'flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/75 text-sm text-zinc-100 shadow transition hover:bg-black focus-visible:opacity-100'
  const nome = c.tipo === 'cofanetto' && !c.parti ? c.disco.titolo : c.titolo
  return (
    <span className="absolute left-1.5 top-1.5 z-10 flex gap-1.5 opacity-0 transition group-hover/carta:opacity-100 group-focus-within/carta:opacity-100 [@media(hover:none)]:opacity-100">
      {onSegnaVisto && (
        <button type="button" aria-label={`Segna «${nome}» come visto`} title="Segna come visto" onClick={onSegnaVisto} className={`${tondo} hover:text-emerald-300`}>
          ✓
        </button>
      )}
      <button type="button" aria-label={`Togli «${c.titolo}» da Continua a guardare`} title="Togli da Continua a guardare" onClick={onTogli} className={`${tondo} hover:text-red-300`}>
        ✕
      </button>
    </span>
  )
}

// Il titolo in primo piano, col suo fotogramma a tutta larghezza.
function PrimoPiano({ custodia: c, inCorso, onGuarda, onTogli }: { custodia: Custodia; inCorso: boolean; onGuarda: (c: Custodia) => void; onTogli?: () => void }) {
  const retro = useRetroCustodia(c, true)
  const pronto = retro.stato === 'pronto' ? retro.retro : null
  const sfondo = pronto?.immagine ? backdropUrl(pronto.immagine, 'w1280') : null
  const verbo = c.disco.stato === 'riprendi' ? 'Riprendi' : inCorso ? 'Continua' : 'Guarda'
  return (
    <section aria-label="In primo piano" className="relative overflow-hidden rounded-2xl border border-theatre-800 bg-theatre-900">
      {sfondo && <img src={sfondo} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
      <div className="absolute inset-0 bg-gradient-to-r from-theatre-950 via-theatre-950/80 to-transparent" aria-hidden="true" />
      <div className="relative flex min-h-56 max-w-xl flex-col justify-end gap-2 p-6 sm:min-h-72 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-projector">{inCorso ? 'Continua a guardare' : 'Il commesso consiglia'}</p>
        <h2 className="font-display text-4xl leading-none tracking-wide text-zinc-50 sm:text-5xl">{c.titolo}</h2>
        {pronto?.slogan && <p className="text-sm italic text-zinc-300">{pronto.slogan}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" onClick={() => onGuarda(c)}>
            ▶ {verbo}
            {c.disco.episodio ? ` ${c.disco.episodio}` : c.tipo === 'cofanetto' ? ` «${c.disco.titolo}»` : ''}
          </button>
          {onTogli && (
            <button type="button" onClick={onTogli} className="text-sm text-zinc-300 underline-offset-4 hover:text-zinc-50 hover:underline">
              ✕ Togli da Continua a guardare
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
