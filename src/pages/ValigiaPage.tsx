import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState, Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { taglia } from '../lib/filmOffline'
import { durataLeggibile } from '../lib/commesso'
import { useValigia, type StatoVoce } from '../lib/useValigia'
import { normalizzaTitolo } from '../lib/streaming'
import type { VideoValigia } from '../lib/valigia'

// La valigia per i viaggi (vedi valigia.ts): si sceglie dalla videoteca cosa
// salvare sul dispositivo per guardarlo senza rete, e Ciak dice se ci sta nel
// tempo (giorni per ore al giorno) e nello spazio. I suggerimenti entrano solo
// se li si aggiunge. Poi si salva tutto in fila.

const GIORNI = [1, 2, 3, 5, 7, 10, 14]
const ORE = [1, 2, 3, 4, 6]
const SEGNO: Record<StatoVoce, string> = { attesa: '⏳', salvo: '💾', fatto: '✅', errore: '⚠️' }
// Quanti risultati della ricerca e quanti suggerimenti si mostrano.
const RISULTATI = 30
const SUGGERIMENTI = 8

function Riga({ c, segno, azione }: { c: VideoValigia; segno?: string; azione?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <span aria-hidden="true" className="w-6 text-center">
        {segno ?? '🎬'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-zinc-100">{c.titolo}</span>
        <span className="block text-xs text-zinc-400">
          {c.motivo} · {durataLeggibile(c.minuti)} · {c.stimato ? 'circa ' : ''}
          {taglia(c.byte)}
        </span>
      </span>
      {azione}
    </li>
  )
}

export default function ValigiaPage() {
  const { user } = useAuth()
  const v = useValigia(user)
  const { elenco, scelti, totale } = v
  const [cerca, setCerca] = useState('')
  const trovati = useMemo(() => {
    const q = normalizzaTitolo(cerca)
    if (!q) return []
    const dentro = new Set(scelti.map((c) => c.id))
    return v.tutti.filter((c) => !dentro.has(c.id) && normalizzaTitolo(c.titolo).includes(q)).slice(0, RISULTATI)
  }, [cerca, v.tutti, scelti])
  const troppoSpazio = v.byteUtili !== null && totale.byte > v.byteUtili
  const troppoTempo = totale.minuti > v.minutiDisponibili
  const collegato = elenco.casaCollegata || elenco.cartella !== null

  const intestazione = (
    <PageHeader eyebrow="Videoteca" title="Prepara la valigia" subtitle="Per un viaggio senza rete: scegli tu cosa salvare sul dispositivo, e Ciak ti dice se ci sta nel tempo e nello spazio.">
      <Link to="/streaming" className="btn-ghost shrink-0">
        ← Videoteca
      </Link>
    </PageHeader>
  )
  if (!collegato) {
    return (
      <div>
        {intestazione}
        <EmptyState title="Nessuna videoteca collegata" message="Collega la cartella dei film o il server di casa dalla pagina Streaming: poi qui Ciak prepara la valigia." icon="🧳" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {intestazione}
      {elenco.cartellaDaRiaprire && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
          Per salvare i video della cartella del PC ridai il permesso:
          <ScegliCartella riapri etichetta={`📂 Riapri la cartella «${elenco.cartella}»`} className="btn-primary" onFatto={() => void elenco.cartellaPronta()} onErrore={elenco.setErrore} />
        </p>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm text-zinc-300">
          Per quanti giorni
          <select value={v.giorni} onChange={(e) => v.setGiorni(Number(e.target.value))} className="input-cine mt-1 block">
            {GIORNI.map((g) => (
              <option key={g} value={g}>
                {g === 1 ? '1 giorno' : `${g} giorni`}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-zinc-300">
          Ore al giorno
          <select value={v.orePerGiorno} onChange={(e) => v.setOrePerGiorno(Number(e.target.value))} className="input-cine mt-1 block">
            {ORE.map((o) => (
              <option key={o} value={o}>
                {o === 1 ? '1 ora' : `${o} ore`}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-zinc-400">{v.liberi === null ? 'Non so quanto spazio c’è sul dispositivo.' : `Spazio libero per Ciak: ${taglia(v.liberi)}.`}</p>
      </div>

      {v.messaggio && (
        <p role="alert" className="text-sm text-amber-300">
          {v.messaggio}
        </p>
      )}

      {v.salvatiOra.length > 0 && (
        <section aria-label="Salvati ora" className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2">
          <h2 className="text-sm font-semibold text-emerald-300">Salvati in Ciak, pronti per il viaggio</h2>
          <ul className="mt-1 space-y-0.5 text-sm text-zinc-200">
            {v.salvatiOra.map((c) => (
              <li key={c.id}>✅ {c.titolo}</li>
            ))}
          </ul>
        </section>
      )}

      {!v.pronto ? (
        <Loader label="Leggo la videoteca…" />
      ) : (
        <>
          <section aria-label="In valigia" className="space-y-2">
            <h2 className="font-display text-2xl tracking-wide text-zinc-100">
              In valigia: {scelti.length} video, {durataLeggibile(totale.minuti)}, {taglia(totale.byte) || '0 MB'}
            </h2>
            {scelti.length === 0 ? (
              <p className="text-sm text-zinc-400">La valigia è vuota: cerca qui sotto cosa vuoi portare, o aggiungi un suggerimento.</p>
            ) : (
              <>
                <p className={`text-sm ${troppoSpazio || troppoTempo ? 'text-amber-300' : 'text-zinc-400'}`} role="status">
                  {troppoSpazio
                    ? `Non ci sta: supera di ${taglia(totale.byte - (v.byteUtili ?? 0))} lo spazio sul dispositivo. Togli qualcosa.`
                    : troppoTempo
                      ? `Ci sta nello spazio, ma è più del tempo che avrai (${durataLeggibile(v.minutiDisponibili)}).`
                      : `Ci sta: avanzano ${durataLeggibile(v.minutiDisponibili - totale.minuti)} di tempo.`}
                  <button onClick={v.svuota} disabled={v.inCorso} className="ml-2 text-projector hover:underline">
                    Svuota
                  </button>
                </p>
                <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
                  {scelti.map((c) => (
                    <Riga
                      key={c.id}
                      c={c}
                      segno={v.stati[c.id] ? SEGNO[v.stati[c.id]] : undefined}
                      azione={
                        !v.stati[c.id] && (
                          <button onClick={() => v.togli(c.id)} disabled={v.inCorso} className="text-sm text-zinc-400 hover:text-zinc-200" aria-label={`Togli ${c.titolo}`}>
                            Togli
                          </button>
                        )
                      }
                    />
                  ))}
                </ul>
                <button onClick={() => void v.salvaTutto()} disabled={v.inCorso || troppoSpazio} className="btn-primary">
                  {v.inCorso ? 'Salvo in Ciak…' : `🧳 Salva in Ciak (${scelti.length})`}
                </button>
              </>
            )}
          </section>

          <section aria-label="Aggiungi dalla videoteca" className="space-y-2">
            <h2 className="font-display text-xl tracking-wide text-zinc-100">Aggiungi dalla videoteca</h2>
            <input
              type="search"
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              aria-label="Cerca nella videoteca cosa portare"
              placeholder="🔍 Un film, una serie…"
              className="input-cine w-full sm:max-w-md"
            />
            {cerca.trim() && trovati.length === 0 && <p className="text-sm text-zinc-400">Niente con «{cerca.trim()}» che non sia già in valigia o salvato.</p>}
            {trovati.length > 0 && (
              <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
                {trovati.map((c) => (
                  <Riga
                    key={c.id}
                    c={c}
                    azione={
                      <button onClick={() => v.aggiungi(c.id)} className="text-sm text-projector hover:underline" aria-label={`Aggiungi ${c.titolo}`}>
                        + Aggiungi
                      </button>
                    }
                  />
                ))}
              </ul>
            )}
          </section>

          {v.suggerimenti.length > 0 && (
            <section aria-label="Suggerimenti" className="space-y-2">
              <h2 className="font-display text-xl tracking-wide text-zinc-100">Suggerimenti</h2>
              <p className="text-sm text-zinc-400">Ciò che stai guardando e i film della tua lista «da vedere»: entrano solo se li aggiungi.</p>
              <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
                {v.suggerimenti.slice(0, SUGGERIMENTI).map((c) => (
                  <Riga
                    key={c.id}
                    c={c}
                    azione={
                      <button onClick={() => v.aggiungi(c.id)} className="text-sm text-projector hover:underline" aria-label={`Aggiungi ${c.titolo}`}>
                        + Aggiungi
                      </button>
                    }
                  />
                ))}
              </ul>
            </section>
          )}
          <p className="text-xs text-zinc-500">
            I video del server di casa che il browser non legge così come sono li converte Jellyfin mentre li manda: col PC acceso. Quelli visti si tolgono dalla loro pagina, «Elimina dal dispositivo».
          </p>
        </>
      )}
    </div>
  )
}
