import { useEffect, useMemo, useState } from 'react'
import SchedaScena from './SchedaScena'
import CaroselloVetrina from './CaroselloVetrina'
import { chiaveScena } from '../lib/sceneTitoli'
import { useSceneTitoli } from '../lib/useSceneTitoli'
import { etichettaNovita, primiPiani } from '../lib/vetrina'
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
// streaming: un carosello coi titoli in primo piano (ciò che stavi guardando
// per primo), ognuno con la sua scena, il logo e «▶ Riprendi»; sotto, file
// che scorrono: ciò che è in corso, gli ultimi arrivi (gli espositori della
// Cineteca) e ciò che il commesso consiglia, in schede orizzontali con la
// scena del film. Qui una scheda fa partire subito il suo disco.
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

  const piani = useMemo(() => primiPiani({ inCorso, novita, consigliati }), [inCorso, novita, consigliati])
  const file: { titolo: string; custodie: Custodia[] }[] = [
    { titolo: 'Continua a guardare', custodie: inCorso },
    { titolo: 'Aggiunti di recente', custodie: novita },
    { titolo: 'Il commesso consiglia', custodie: consigliati },
  ].filter((f) => f.custodie.length > 0)
  // Le scene delle schede: quelle già note subito, le altre arrivano dal catalogo.
  const scene = useSceneTitoli(file.flatMap((f) => f.custodie.flatMap((c) => chiaveScena(c) ?? [])))
  // «Nuovo» solo su ciò che è fra gli arrivi (una cartella copiata in blocco non lo è).
  const adesso = Date.now()
  const arrivi = new Set(novita.map((c) => c.id))
  if (piani.length === 0 && file.length === 0) return null

  return (
    <div className="mb-8 space-y-7">
      <CaroselloVetrina voci={piani} nomiGeneri={nomiGeneri} onGuarda={onGuarda} onTogli={(c) => setTolti((t) => togli(t, c))} />
      {file.map((f) => (
        <section key={f.titolo} aria-label={f.titolo}>
          <h2 className="mb-2 font-display text-xl tracking-wide text-zinc-100">{f.titolo}</h2>
          {/* La chiave è l'ordine della fila: quando cambia (i gusti dall'archivio
              arrivano dopo e riordinano i consigli) la fila riparte dalla prima
              scheda. Senza, il browser seguiva la scheda agganciata fino al
              suo posto nuovo, e sul telefono la fila si apriva già scorsa a metà. */}
          <FilaScorrevole key={f.custodie.map((c) => c.id).join('|')} etichetta={f.titolo}>
            {f.custodie.map((c) => {
              const chiave = chiaveScena(c)
              return (
                // La larghezza sta qui, sull'elemento della fila: sul pulsante la fila lo schiacciava.
                <li key={c.id} className="group/carta relative w-60 shrink-0 snap-start sm:w-72">
                  <SchedaScena voce={vocePer(c)} scena={chiave ? scene.get(chiave) : undefined} etichetta={arrivi.has(c.id) ? etichettaNovita(c, adesso) : null} onApri={onGuarda} />
                  {f.titolo === 'Continua a guardare' && (
                    <AzioniInCorso custodia={c} onTogli={() => setTolti((t) => togli(t, c))} onSegnaVisto={onSegnaVisto && c.tipo !== 'serie' ? () => onSegnaVisto(c) : undefined} />
                  )}
                </li>
              )
            })}
          </FilaScorrevole>
        </section>
      ))}
    </div>
  )
}

// Sopra la scheda di un titolo in corso, nell'angolo: ✓ visto (un film) e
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
