import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { EmptyState } from '../components/States'
import { battuteDaVtt, cercaDialoghi, perTitolo, type VoceDialoghi } from '../lib/dialoghi'
import { idIndicizzati, salvaDialoghi, tuttiIDialoghi } from '../lib/indiceDialoghi'
import { cartellaCollegata, sottotitoliDellaCartella } from '../lib/cartellaLocale'
import { jellyfinCollegato, sottotitoliEsterniCasa } from '../lib/jellyfin'
import { decodificaTesto, linguaDaNome, srtAVtt } from '../lib/sottotitoli'
import { titoloVideo } from '../lib/fileVideo'
import { formattaTempo } from '../lib/streaming'
import { logFailure } from '../lib/logFailure'

// Cerca nei dialoghi: «quel film dove dicono…», e il film si apre a quel
// punto. L'indice (vedi dialoghi.ts) si riempie da sé con i sottotitoli di
// ciò che si guarda, e in una volta con quelli della cartella collegata.

// Un sottotitolo da leggere nell'indice, da qualunque fonte.
interface FonteSottotitolo {
  id: string
  titolo: string
  lingua: string | null
  testo: () => Promise<string>
}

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

  // Leggere in una volta i sottotitoli di una fonte (la cartella, il server di
  // casa): solo quelli dei video non ancora nell'indice, perché chi è già
  // dentro dal lettore ha il titolo riconosciuto, che vale di più.
  async function leggi(fonte: { nome: string; dove: string; elenca: () => Promise<FonteSottotitolo[]>; rifiuto: string }) {
    setMessaggio(null)
    try {
      const gia = new Set(await idIndicizzati())
      const nuovi = (await fonte.elenca()).filter((s) => !gia.has(s.id))
      setLettura({ fatti: 0, di: nuovi.length })
      let falliti = 0
      let ultimo: unknown = null
      for (const [i, s] of nuovi.entries()) {
        try {
          const battute = battuteDaVtt(srtAVtt(await s.testo()))
          if (battute.length > 0) await salvaDialoghi({ id: s.id, titolo: s.titolo, lingua: s.lingua, battute })
        } catch (e) {
          falliti++
          ultimo = e
        }
        setLettura({ fatti: i + 1, di: nuovi.length })
      }
      if (falliti > 0) logFailure(`Sottotitoli ${fonte.nome} nei dialoghi`)(new Error(`${falliti} file su ${nuovi.length}: ${String(ultimo)}`))
      setMessaggio(nuovi.length === 0 ? `${fonte.dove} non ci sono sottotitoli nuovi da leggere.` : `Letti i sottotitoli di ${nuovi.length - falliti} video.`)
      await ricarica()
    } catch (e) {
      logFailure(`Sottotitoli ${fonte.nome} nei dialoghi`)(e)
      setMessaggio(fonte.rifiuto)
    } finally {
      setLettura(null)
    }
  }

  const leggiCartella = () =>
    leggi({
      nome: 'della cartella',
      dove: 'Nella cartella',
      rifiuto: 'La cartella non si è lasciata leggere: riaprila dalla videoteca e riprova.',
      elenca: async () =>
        (await sottotitoliDellaCartella()).map(({ video, sottotitolo }) => ({
          id: video.id,
          titolo: titoloVideo(video),
          lingua: linguaDaNome(sottotitolo.name),
          testo: async () => decodificaTesto(await sottotitolo.arrayBuffer()),
        })),
    })

  // Del server di casa solo i sottotitoli accanto ai file (vedi
  // sottotitoliEsterniCasa): quelli dentro entrano guardando.
  const leggiCasa = () =>
    leggi({
      nome: 'del server di casa',
      dove: 'Sul server di casa',
      rifiuto: 'Il server di casa non risponde: il PC è acceso, con Jellyfin aperto?',
      elenca: async () =>
        (await sottotitoliEsterniCasa()).map((s) => ({
          ...s,
          testo: async () => {
            const r = await fetch(s.url)
            if (!r.ok) throw new Error(`HTTP ${r.status}`)
            return r.text()
          },
        })),
    })

  const apri = (id: string, titolo: string, t: number) => navigate(`/streaming/${id}`, { state: { titolo, da: Math.max(1, t - ANTICIPO) } })

  return (
    <div className="space-y-6">
      {/* Come la Salute e la Valigia, le altre pagine della videoteca: il ritorno nella testata. */}
      <PageHeader
        eyebrow="Streaming"
        title="Cerca nei dialoghi"
        subtitle={voci === null ? undefined : `${voci.length === 1 ? 'Un titolo' : `${voci.length} titoli`} nell’indice: ogni film che guardi coi sottotitoli si aggiunge da sé.`}
      >
        <div className="flex flex-wrap gap-2">
          <Link to="/streaming" className="btn-ghost whitespace-nowrap">
            ← Videoteca
          </Link>
          {lettura && <span className="self-center text-sm text-zinc-400">Leggo… {lettura.fatti} su {lettura.di}</span>}
          {cartellaCollegata() && (
            <button onClick={() => void leggiCartella()} disabled={lettura !== null} className="btn-ghost">
              📂 Leggi i sottotitoli della cartella
            </button>
          )}
          {jellyfinCollegato() && (
            <button
              onClick={() => void leggiCasa()}
              disabled={lettura !== null}
              className="btn-ghost"
              title="Quelli accanto ai file. Quelli dentro i file entrano nell’indice quando guardi il video."
            >
              🏠 Leggi i sottotitoli del server di casa
            </button>
          )}
        </div>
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
