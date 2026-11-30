import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { EmptyState } from '../components/States'
import { battuteDaVtt, cercaDialoghi, perTitolo, type VoceDialoghi } from '../lib/dialoghi'
import { idIndicizzati, salvaDialoghi, tuttiIDialoghi } from '../lib/indiceDialoghi'
import { cartellaCollegata, sottotitoliDellaCartella } from '../lib/cartellaLocale'
import { decodificaTesto, linguaDaNome, srtAVtt } from '../lib/sottotitoli'
import { titoloVideo } from '../lib/fileVideo'
import { formattaTempo } from '../lib/streaming'
import { logFailure } from '../lib/logFailure'

// Cerca nei dialoghi: «quel film dove dicono…», e il film si apre a quel
// punto. L'indice (vedi dialoghi.ts) si riempie da sé con i sottotitoli di
// ciò che si guarda, e in una volta con quelli della cartella collegata.

// Qualche secondo prima della battuta, per sentirla arrivare.
const ANTICIPO = 2

export default function DialoghiPage() {
  const navigate = useNavigate()
  const [voci, setVoci] = useState<VoceDialoghi[] | null>(null)
  const [domanda, setDomanda] = useState('')
  const cercata = useDeferredValue(domanda)
  const [lettura, setLettura] = useState<{ fatti: number; di: number } | null>(null)
  const [messaggio, setMessaggio] = useState<string | null>(null)

  const ricarica = () =>
    tuttiIDialoghi().then(setVoci, (e: unknown) => {
      logFailure('Indice dei dialoghi')(e)
      setVoci([])
    })
  useEffect(() => {
    void ricarica()
  }, [])

  const gruppi = useMemo(() => perTitolo(cercaDialoghi(voci ?? [], cercata)), [voci, cercata])

  // I sottotitoli della cartella, quelli dei video non ancora nell'indice:
  // chi è già dentro dal lettore ha il titolo riconosciuto, che vale di più.
  async function leggiCartella() {
    setMessaggio(null)
    try {
      const gia = new Set(await idIndicizzati())
      const nuovi = (await sottotitoliDellaCartella()).filter((s) => !gia.has(s.video.id))
      setLettura({ fatti: 0, di: nuovi.length })
      let falliti = 0
      let ultimo: unknown = null
      for (const [i, { video, sottotitolo }] of nuovi.entries()) {
        try {
          const battute = battuteDaVtt(srtAVtt(decodificaTesto(await sottotitolo.arrayBuffer())))
          if (battute.length > 0) await salvaDialoghi({ id: video.id, titolo: titoloVideo(video), lingua: linguaDaNome(sottotitolo.name), battute })
        } catch (e) {
          falliti++
          ultimo = e
        }
        setLettura({ fatti: i + 1, di: nuovi.length })
      }
      if (falliti > 0) logFailure('Sottotitoli della cartella nei dialoghi')(new Error(`${falliti} file su ${nuovi.length}: ${String(ultimo)}`))
      setMessaggio(nuovi.length === 0 ? 'Nella cartella non ci sono sottotitoli nuovi da leggere.' : `Letti i sottotitoli di ${nuovi.length - falliti} video.`)
      await ricarica()
    } catch (e) {
      logFailure('Sottotitoli della cartella nei dialoghi')(e)
      setMessaggio('La cartella non si è lasciata leggere: riaprila dalla videoteca e riprova.')
    } finally {
      setLettura(null)
    }
  }

  const apri = (id: string, titolo: string, t: number) => navigate(`/streaming/${id}`, { state: { titolo, da: Math.max(1, t - ANTICIPO) } })

  return (
    <div className="space-y-6">
      <Link to="/streaming" className="text-sm text-zinc-400 hover:text-zinc-200">
        ← Torna ai film
      </Link>
      <PageHeader
        eyebrow="Videoteca"
        title="Cerca nei dialoghi"
        subtitle={voci === null ? undefined : `${voci.length === 1 ? 'Un titolo' : `${voci.length} titoli`} nell’indice: ogni film che guardi coi sottotitoli si aggiunge da sé.`}
      >
        {cartellaCollegata() && (
          <button onClick={() => void leggiCartella()} disabled={lettura !== null} className="btn-ghost">
            {lettura ? `Leggo… ${lettura.fatti} su ${lettura.di}` : '📂 Leggi i sottotitoli della cartella'}
          </button>
        )}
      </PageHeader>
      {messaggio && (
        <p role="status" className="text-sm text-zinc-300">
          {messaggio}
        </p>
      )}

      <input
        type="search"
        value={domanda}
        onChange={(e) => setDomanda(e.target.value)}
        aria-label="Una battuta da cercare"
        placeholder="«Ti piacciono i film di gladiatori?»"
        className="input-cine w-full"
        autoFocus
      />

      {voci !== null && voci.length === 0 ? (
        <EmptyState
          title="L’indice è ancora vuoto"
          message="Si riempie guardando: ogni film o episodio che apri coi sottotitoli entra qui. Con la cartella collegata puoi anche leggerli tutti in una volta."
        />
      ) : cercata.trim().length >= 3 && gruppi.length === 0 ? (
        <p className="text-sm text-zinc-400">Nessuna battuta con «{cercata.trim()}».</p>
      ) : (
        <ul className="space-y-5">
          {gruppi.map((g) => (
            <li key={g.id}>
              <h2 className="font-display text-xl tracking-wide text-zinc-100">{g.titolo}</h2>
              <ul className="mt-2 space-y-1">
                {g.battute.map((b) => (
                  <li key={b.t}>
                    <button
                      onClick={() => apri(g.id, g.titolo, b.t)}
                      className="flex w-full items-baseline gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5"
                      aria-label={`${g.titolo}, a ${formattaTempo(b.t)}: ${b.testo}`}
                    >
                      <span className="shrink-0 tabular-nums text-sm text-projector">▶ {formattaTempo(b.t)}</span>
                      <span className="text-zinc-200">«{evidenzia(b.testo, cercata.trim())}»</span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// La parola cercata in grassetto, quando si trova così com'è scritta.
function evidenzia(testo: string, cercata: string) {
  const i = testo.toLowerCase().indexOf(cercata.toLowerCase())
  if (!cercata || i < 0) return testo
  return (
    <>
      {testo.slice(0, i)}
      <mark className="rounded bg-projector/30 px-0.5 text-zinc-50">{testo.slice(i, i + cercata.length)}</mark>
      {testo.slice(i + cercata.length)}
    </>
  )
}
