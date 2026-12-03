import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState, Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { taglia } from '../lib/filmOffline'
import { durataLeggibile } from '../lib/commesso'
import { useValigia, type StatoVoce } from '../lib/useValigia'

// La valigia per i viaggi (vedi valigia.ts): si dice per quanti giorni e
// quante ore al giorno, e Ciak propone cosa salvare sul dispositivo per
// guardarlo senza rete, nello spazio che c'è. Si toglie ciò che non si vuole,
// e si salva tutto in fila.

const GIORNI = [1, 2, 3, 5, 7, 10, 14]
const ORE = [1, 2, 3, 4, 6]
const SEGNO: Record<StatoVoce, string> = { attesa: '⏳', salvo: '💾', fatto: '✅', errore: '⚠️' }

export default function ValigiaPage() {
  const { user } = useAuth()
  const v = useValigia(user)
  const { elenco, piano } = v
  const collegato = elenco.casaCollegata || elenco.cartella !== null

  const intestazione = (
    <PageHeader eyebrow="Videoteca" title="Prepara la valigia" subtitle="Per un viaggio senza rete: Ciak sceglie cosa salvare sul dispositivo, prima ciò che stai guardando, poi i film che hai in lista da vedere.">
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
      ) : v.candidati.length === 0 ? (
        <EmptyState title="Niente da mettere in valigia" message="Ciak propone gli episodi dopo l’ultimo visto delle serie cominciate, i film lasciati a metà e quelli nella tua lista «da vedere» che hai nella videoteca. Ora non ce n’è, o sono già salvati." icon="🧳" />
      ) : (
        <>
          <section aria-label="In valigia" className="space-y-2">
            <h2 className="font-display text-2xl tracking-wide text-zinc-100">
              In valigia: {piano.scelti.length} video, {durataLeggibile(piano.minuti)}, {taglia(piano.byte) || '0 MB'}
            </h2>
            {piano.fuori > 0 && (
              <p className="text-sm text-zinc-400">
                {piano.fuori === 1 ? 'Un altro non ci sta' : `Altri ${piano.fuori} non ci stanno`} nel tempo o nello spazio.
                {v.esclusi > 0 && (
                  <button onClick={v.rimettiTutti} className="ml-2 text-projector hover:underline">
                    Rimetti quelli tolti
                  </button>
                )}
              </p>
            )}
            <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
              {piano.scelti.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                  <span aria-hidden="true" className="w-6 text-center">
                    {v.stati[c.id] ? SEGNO[v.stati[c.id]] : '🎬'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-zinc-100">{c.titolo}</span>
                    <span className="block text-xs text-zinc-400">
                      {c.motivo} · {durataLeggibile(c.minuti)} · {c.stimato ? 'circa ' : ''}
                      {taglia(c.byte)}
                    </span>
                  </span>
                  {!v.stati[c.id] && (
                    <button onClick={() => v.togli(c.id)} disabled={v.inCorso} className="text-sm text-zinc-400 hover:text-zinc-200" aria-label={`Togli ${c.titolo}`}>
                      Togli
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <button onClick={() => void v.salvaTutto()} disabled={v.inCorso || piano.scelti.length === 0} className="btn-primary">
            {v.inCorso ? 'Salvo in Ciak…' : `🧳 Salva in Ciak (${piano.scelti.length})`}
          </button>
          <p className="text-xs text-zinc-500">
            I video del server di casa che il browser non legge così come sono li converte Jellyfin mentre li manda: col PC acceso. Quelli visti si tolgono dalla loro pagina, «Elimina dal dispositivo».
          </p>
        </>
      )}
    </div>
  )
}
