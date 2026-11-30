import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import SezioneSalute from '../components/SezioneSalute'
import Modal from '../components/Modal'
import SceltaTitolo from '../components/SceltaTitolo'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState, Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { useEsameVideoteca } from '../lib/useEsameVideoteca'
import { useStagioniSerie } from '../lib/useStagioniSerie'
import { buchiDelleSerie, descriviMancanti, idSerieTmdb } from '../lib/stagioniTmdb'
import { daRiconoscere, doppioni, nomeDi, rotti, senzaItaliano } from '../lib/saluteVideoteca'
import { raggruppaSerie } from '../lib/videoteca'
import { abbinaAMano, voceVuota } from '../lib/riconoscimento'
import { filmDaCercare } from '../lib/sottotitoli'
import { cancellabileDalDisco, cancellaDalDisco } from '../lib/cartellaLocale'
import { eLocale } from '../lib/filmLocali'
import { dimenticaVideoteca } from '../lib/useVideoteca'
import { logFailure } from '../lib/logFailure'
import type { VideoFile } from '../lib/fileVideo'
import type { MediaItem } from '../lib/types'

// La salute della videoteca: cosa non va nei file, trovato da Ciak invece che
// un film alla volta guardando (file scaricati a metà, MKV che il browser non
// apre, titoli mai riconosciuti, doppioni, film senza italiano, episodi
// usciti che nella cartella non ci sono). Ogni voce ha accanto cosa fare.
// Le regole stanno in saluteVideoteca.ts, l'esame dei file in esameFile.ts.

const dimensione = (byte: number | null) => (!byte ? '' : byte >= 1024 ** 3 ? `${(byte / 1024 ** 3).toFixed(1)} GB` : `${Math.round(byte / 1024 ** 2)} MB`)
const dove = (v: VideoFile) => (eLocale(v.id) ? 'cartella del PC' : 'server di casa')

export default function SalutePage() {
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const { archivio, setArchivio, video, nonRiproducibili, caricato, caricando } = elenco
  const collegato = elenco.casaCollegata || elenco.cartella !== null
  const pronto = caricato && !caricando
  const esame = useEsameVideoteca(pronto)
  const esami = esame.esami
  const [scelta, setScelta] = useState<VideoFile | null>(null)
  const [messaggio, setMessaggio] = useState<string | null>(null)
  const [cancellando, setCancellando] = useState<string | null>(null)

  const serie = useMemo(
    () => raggruppaSerie(video.map((v) => ({ id: v.id, name: v.name, cartella: v.cartella, serie: v.serie ?? null, voce: archivio.get(v.id) }))).serie,
    [video, archivio],
  )
  const idSerie = useMemo(() => idSerieTmdb(serie), [serie])
  const stagioni = useStagioniSerie(idSerie)
  const buchi = useMemo(() => [...buchiDelleSerie(serie, stagioni)].map(([chiave, b]) => ({ chiave, titolo: serie.find((g) => g.chiave === chiave)?.titolo ?? chiave, buchi: b })), [serie, stagioni])
  const serieSenzaRisposta = idSerie.filter((id) => !stagioni.has(id)).length

  const tutti = useMemo(() => [...video, ...nonRiproducibili], [video, nonRiproducibili])
  const vuoto = useMemo(() => new Map(), [])
  const fileRotti = useMemo(() => rotti(tutti, esami ?? vuoto), [tutti, esami, vuoto])
  // Un file rotto va riscaricato, non riconosciuto: sta solo fra i rotti.
  const nonRiconosciuti = useMemo(() => daRiconoscere(video.filter((v) => !esami?.get(v.id)?.rotto), archivio), [video, esami, archivio])
  const doppi = useMemo(() => doppioni(video, archivio), [video, archivio])
  const senzaIt = useMemo(() => senzaItaliano(video.filter((v) => !esami?.get(v.id)?.rotto), esami ?? vuoto, archivio), [video, esami, archivio, vuoto])
  const attesaEsame = !esami || esame.inCorso ? 'Controllo i file…' : null

  // Un file cancellato dal disco non si recupera: lo si chiede, e lo si dice.
  async function cancella(v: VideoFile) {
    if (!eLocale(v.id)) {
      setMessaggio(`«${v.name}» sta sul server di casa: si cancella dal PC (Esplora file), poi torna qui.`)
      return
    }
    if (!cancellabileDalDisco()) {
      setMessaggio('Questo browser lascia solo leggere i file: per cancellarli apri Ciak con Chrome o Edge, oppure cancellali da Esplora file.')
      return
    }
    if (!window.confirm(`Vuoi cancellare «${v.name}» dal disco, coi suoi sottotitoli?\nNon finisce nel Cestino: non si recupera.`)) return
    setCancellando(v.id)
    setMessaggio(null)
    try {
      await cancellaDalDisco([v.id])
      setMessaggio(`«${v.name}» è stato cancellato dal disco.`)
      dimenticaVideoteca()
      await elenco.carica()
      esame.rifai()
    } catch (e) {
      setMessaggio(`Cancellazione di «${v.name}» non riuscita: ${e instanceof Error ? e.message : 'errore sconosciuto'}`)
      logFailure('Salute della videoteca: cancellazione dal disco')(e)
    } finally {
      setCancellando(null)
    }
  }

  async function riconosci(item: MediaItem) {
    if (!user || !scelta) return
    try {
      const salvati = await abbinaAMano(user.id, [scelta], item)
      setArchivio((prima) => {
        const dopo = new Map(prima)
        for (const [id, campi] of salvati) dopo.set(id, { ...(prima.get(id) ?? voceVuota(id)), ...campi })
        return dopo
      })
      dimenticaVideoteca()
      setMessaggio(`«${scelta.name}» ora è «${item.title}».`)
    } catch (e) {
      setMessaggio((e as Error).message)
    } finally {
      setScelta(null)
    }
  }

  const bottoneCancella = (v: VideoFile, etichetta = '🗑 Cancella dal disco') =>
    eLocale(v.id) ? (
      <button type="button" className="btn-ghost px-3 py-1" disabled={cancellando !== null} onClick={() => void cancella(v)} aria-label={`Cancella dal disco «${v.name}»`}>
        {cancellando === v.id ? 'Cancello…' : etichetta}
      </button>
    ) : (
      <span className="text-xs text-zinc-500">Si cancella dal PC del server</span>
    )

  const intestazione = (
    <PageHeader eyebrow="Streaming" title="Salute della videoteca" subtitle="Cosa non va nei file della videoteca, e cosa fare: file rotti, formati che il browser non apre, titoli da riconoscere, doppioni, sottotitoli italiani ed episodi mancanti.">
      <Link to="/streaming" className="btn-ghost">
        ← Videoteca
      </Link>
    </PageHeader>
  )

  if (!collegato) {
    return (
      <div>
        {intestazione}
        <EmptyState title="Nessuna videoteca collegata" message="Collega la cartella dei film o il server di casa dalla pagina Streaming: poi qui Ciak controlla i loro file." icon="🩺" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {intestazione}
      {elenco.cartellaDaRiaprire && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
          Per controllare la cartella del PC ridai il permesso:
          <ScegliCartella riapri etichetta={`📂 Riapri la cartella «${elenco.cartella}»`} className="btn-primary" onFatto={() => void elenco.cartellaPronta()} onErrore={elenco.setErrore} />
        </p>
      )}
      {messaggio && (
        <p role="status" className="rounded-lg bg-theatre-900 px-3 py-2 text-sm text-zinc-200">
          {messaggio}
        </p>
      )}
      {esame.problemi.map((p) => (
        <p key={p} role="alert" className="text-sm text-amber-300">
          {p}
        </p>
      ))}
      {!pronto ? (
        <Loader label="Leggo la videoteca…" />
      ) : (
        <>
          <p className="text-sm text-zinc-400">
            {tutti.length === 1 ? 'Un video' : `${tutti.length} video`} nella videoteca.{' '}
            <button type="button" className="text-projector hover:underline" onClick={esame.rifai} disabled={esame.inCorso}>
              ↻ Ricontrolla
            </button>
          </p>

          <SezioneSalute
            icona="🧨"
            titolo="File rotti"
            spiegazione="Non si aprono: scaricati a metà, o cominciano con dati vuoti (il lettore resta nero). Vanno riscaricati."
            tuttoBene="Nessun file rotto"
            voci={fileRotti}
            attesa={attesaEsame}
            chiave={(v) => v.id}
          >
            {(v) => (
              <>
                <span className="min-w-0">
                  <span className="block truncate text-zinc-100">{v.name}</span>
                  <span className="text-xs text-zinc-500">
                    {dove(v)} {dimensione(v.size) && `· ${dimensione(v.size)}`}
                  </span>
                </span>
                {bottoneCancella(v)}
              </>
            )}
          </SezioneSalute>

          <SezioneSalute
            icona="🎞️"
            titolo="Non si aprono nel browser"
            spiegazione="MKV, AVI e gli altri formati: il lettore di Ciak apre gli MP4. Convertili con prepara-ciak (nella cartella «strumenti») e premi «Aggiorna» nella videoteca."
            tuttoBene="Sono tutti MP4"
            voci={nonRiproducibili}
            chiave={(v) => v.id}
          >
            {(v) => (
              <span className="min-w-0">
                <span className="block truncate text-zinc-100">{v.name}</span>
                <span className="text-xs text-zinc-500">{[v.categoria, v.cartella].filter(Boolean).join(' / ')}</span>
              </span>
            )}
          </SezioneSalute>

          <SezioneSalute
            icona="❓"
            titolo="Da riconoscere"
            spiegazione="TMDB non li ha trovati dal nome del file: senza titolo non hanno locandina, né «visto», né il posto giusto sugli scaffali."
            tuttoBene="Tutti riconosciuti"
            voci={nonRiconosciuti}
            chiave={(v) => v.id}
          >
            {(v) => (
              <>
                <span className="min-w-0 truncate text-zinc-100">{v.name}</span>
                <button type="button" className="btn-ghost px-3 py-1" onClick={() => setScelta(v)} aria-label={`Riconosci «${v.name}»`}>
                  🔎 Riconosci
                </button>
              </>
            )}
          </SezioneSalute>

          <SezioneSalute
            icona="👯"
            titolo="Doppioni"
            spiegazione="Lo stesso film, o lo stesso episodio, in più file: occupano spazio due volte. Il più grande è in cima, di solito è quello da tenere."
            tuttoBene="Nessun doppione"
            voci={doppi}
            chiave={(d) => d.chiave}
          >
            {(d) => (
              <div className="w-full">
                <p className="font-medium text-zinc-100">{d.titolo}</p>
                <ul aria-label={`File di ${d.titolo}`} className="mt-1 space-y-1">
                  {d.file.map((v) => (
                    <li key={v.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-zinc-300">
                        {v.name} <span className="text-xs text-zinc-500">· {dove(v)} {dimensione(v.size) && `· ${dimensione(v.size)}`}</span>
                      </span>
                      {bottoneCancella(v, '🗑 Cancella questo')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SezioneSalute>

          <SezioneSalute
            icona="💬"
            titolo="Senza sottotitoli in italiano"
            spiegazione="Né dentro il file né accanto, né salvati in Ciak. Aprendoli, il lettore li cerca su OpenSubtitles e li salva accanto al video."
            tuttoBene="Hanno tutti l’italiano"
            voci={senzaIt}
            attesa={attesaEsame}
            chiave={(g) => g.chiave}
          >
            {(g) => (
              <>
                <span className="min-w-0">
                  <span className="block truncate text-zinc-100">{g.titolo}</span>
                  {/* Di un film il nome del file: due copie dello stesso film si distinguono. */}
                  <span className="text-xs text-zinc-500">{g.totale > 1 ? `${g.file.length} episodi su ${g.totale}` : g.file[0].name}</span>
                </span>
                <Link to={`/streaming/${g.file[0].id}`} className="btn-ghost px-3 py-1" aria-label={`Apri «${g.totale > 1 ? nomeDi(g.file[0], archivio) : g.titolo}» e cerca i sottotitoli`}>
                  ▶ Apri e cerca
                </Link>
              </>
            )}
          </SezioneSalute>

          <SezioneSalute
            icona="📺"
            titolo="Episodi mancanti"
            spiegazione="Episodi già usciti (secondo TMDB) che nella videoteca non ci sono, e stagioni nuove. Quelli annunciati e non ancora trasmessi non contano."
            tuttoBene="Alle serie non manca niente"
            voci={buchi}
            attesa={serieSenzaRisposta > 0 ? `Chiedo a TMDB gli episodi usciti di ${serieSenzaRisposta === 1 ? '1 serie' : `${serieSenzaRisposta} serie`}…` : null}
            chiave={(s) => s.chiave}
          >
            {(s) => (
              <div className="w-full">
                <p className="font-medium text-zinc-100">{s.titolo}</p>
                <ul aria-label={`Mancanti di ${s.titolo}`} className="text-zinc-400">
                  {s.buchi.map((b) => (
                    <li key={b.stagione}>
                      Stagione {b.stagione}: {b.nellaCartella === 0 ? `uscita (${b.totale} episodi), nella videoteca non c’è` : descriviMancanti(b.mancanti)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SezioneSalute>
        </>
      )}
      {scelta && (
        <Modal title={`Di che titolo è «${scelta.name}»?`} onClose={() => setScelta(null)}>
          <SceltaTitolo ricercaIniziale={filmDaCercare(scelta.name, scelta.cartella, scelta.serie ?? null).titolo} onScegli={riconosci} />
        </Modal>
      )}
    </div>
  )
}
