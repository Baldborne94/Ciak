import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import SezioneSalute from '../components/SezioneSalute'
import RiepilogoSalute from '../components/RiepilogoSalute'
import RigheDimenticabili from '../components/RigheDimenticabili'
import Modal from '../components/Modal'
import SceltaTitolo from '../components/SceltaTitolo'
import ScegliCartella from '../components/ScegliCartella'
import { EmptyState, Loader } from '../components/States'
import { useAuth } from '../lib/auth'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import { useEsameVideoteca } from '../lib/useEsameVideoteca'
import { useRigheOrfane } from '../lib/useRigheOrfane'
import { useStagioniSerie } from '../lib/useStagioniSerie'
import { buchiDelleSerie, descriviMancanti, idSerieTmdb } from '../lib/stagioniTmdb'
import { daRiconoscere, doppioni, nomeDi, rotti, senzaItaliano } from '../lib/saluteVideoteca'
import { daLiberare, mesiFa } from '../lib/fareSpazio'
import { bollinoQualita, qualitaDaNome } from '../lib/qualitaVideo'
import { listAll } from '../lib/userTitles'
import { usePersistedState } from '../lib/usePersistedState'
import { raggruppaSerie } from '../lib/videoteca'
import { abbinaAMano, voceVuota } from '../lib/riconoscimento'
import { filmDaCercare } from '../lib/sottotitoli'
import { cancellabileDalDisco, cancellaDalDisco } from '../lib/cartellaLocale'
import { eLocale } from '../lib/filmLocali'
import { dimenticaVideoteca } from '../lib/useVideoteca'
import { logFailure } from '../lib/logFailure'
import type { VideoFile } from '../lib/fileVideo'
import type { MediaItem, UserTitle } from '../lib/types'

// La salute della videoteca: cosa non va nei file, trovato da Ciak invece che
// un film alla volta guardando (file scaricati a metà, MKV che il browser non
// apre, titoli mai riconosciuti, doppioni, film senza italiano, episodi
// usciti che nella cartella non ci sono). Ogni voce ha accanto cosa fare.
// Le regole stanno in saluteVideoteca.ts, l'esame dei file in esameFile.ts.

const dimensione = (byte: number | null) => (!byte ? '' : byte >= 1024 ** 3 ? `${(byte / 1024 ** 3).toFixed(1)} GB` : `${Math.round(byte / 1024 ** 2)} MB`)
// Da quanto tempo si è finito qualcosa, per proporlo da togliere.
const PERIODI = [
  { mesi: 3, label: '3 mesi' },
  { mesi: 6, label: '6 mesi' },
  { mesi: 12, label: 'un anno' },
  { mesi: 24, label: 'due anni' },
]
const quando = (iso: string | null) => (iso ? `visto ${new Date(iso).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}` : 'visto, non si sa quando')
const dove = (v: VideoFile) => (eLocale(v.id) ? 'cartella del PC' : 'server di casa')

export default function SalutePage() {
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const { archivio, setArchivio, video, nonRiproducibili, caricato, caricando } = elenco
  const collegato = elenco.casaCollegata || elenco.cartella !== null
  const pronto = caricato && !caricando
  const esame = useEsameVideoteca(pronto)
  const righe = useRigheOrfane(user?.id, archivio, setArchivio, elenco.lettura)
  const esami = esame.esami
  const [scelta, setScelta] = useState<VideoFile | null>(null)
  const [messaggio, setMessaggio] = useState<string | null>(null)
  const [cancellando, setCancellando] = useState<string | null>(null)

  const serie = useMemo(
    () => raggruppaSerie(video.map((v) => ({ id: v.id, name: v.name, cartella: v.cartella, serie: v.serie ?? null, voce: archivio.get(v.id) })), elenco.vistiNelDiario).serie,
    [video, archivio, elenco.vistiNelDiario],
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

  // Fare spazio: ciò che hai finito da tempo e non ti è rimasto nel cuore
  // (preferiti e voti stanno nell'archivio).
  const [titoli, setTitoli] = useState<UserTitle[] | null>(null)
  useEffect(() => {
    if (!user) return
    listAll(user.id).then(setTitoli, (e: unknown) => {
      logFailure('Salute della videoteca: archivio per fare spazio')(e)
      setTitoli([])
    })
  }, [user])
  const [mesi, setMesi] = usePersistedState('ciak:salute-mesi', 6)
  const liberabili = useMemo(
    () => (titoli ? daLiberare({ video: video.filter((v) => !esami?.get(v.id)?.rotto), archivio, serie, titoli, prima: mesiFa(mesi) }) : []),
    [titoli, video, esami, archivio, serie, mesi],
  )
  const daLiberareTotale = liberabili.reduce((n, l) => n + l.byte, 0)

  // Un file cancellato dal disco non si recupera: lo si chiede, e lo si dice.
  // Più file insieme: una serie intera, o le copie dello stesso film.
  async function cancella(file: VideoFile[], nome: string) {
    if (!file.every((v) => eLocale(v.id))) {
      setMessaggio(`«${nome}» sta sul server di casa: si cancella dal PC (Esplora file), poi torna qui.`)
      return
    }
    if (!cancellabileDalDisco()) {
      setMessaggio('Questo browser lascia solo leggere i file: per cancellarli apri Ciak con Chrome o Edge, oppure cancellali da Esplora file.')
      return
    }
    const quanti = file.length === 1 ? 'coi suoi sottotitoli' : `sono ${file.length} file, coi loro sottotitoli`
    if (!window.confirm(`Vuoi cancellare «${nome}» dal disco, ${quanti}?\nNon finisce nel Cestino: non si recupera.`)) return
    setCancellando(nome)
    setMessaggio(null)
    try {
      await cancellaDalDisco(file.map((v) => v.id))
      setMessaggio(`«${nome}» è stato cancellato dal disco.`)
      dimenticaVideoteca()
      await elenco.carica()
      esame.rifai()
    } catch (e) {
      setMessaggio(`Cancellazione di «${nome}» non riuscita: ${e instanceof Error ? e.message : 'errore sconosciuto'}`)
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
      <button type="button" className="btn-ghost px-3 py-1" disabled={cancellando !== null} onClick={() => void cancella([v], v.name)} aria-label={`Cancella dal disco «${v.name}»`}>
        {cancellando === v.name ? 'Cancello…' : etichetta}
      </button>
    ) : (
      <span className="text-xs text-zinc-500">Si cancella dal PC del server</span>
    )

  const intestazione = (
    <PageHeader eyebrow="Videoteca" title="Salute della videoteca" subtitle="Cosa non va nei file della videoteca, e cosa fare: file rotti, formati che il browser non apre, titoli da riconoscere, doppioni, sottotitoli italiani ed episodi mancanti.">
      <Link to="/streaming" className="btn-ghost shrink-0">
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
          <RiepilogoSalute
            voci={[
              { id: 'salute-rotti', icona: '🧨', titolo: 'File rotti', quanti: fileRotti.length, tono: 'grave', inAttesa: !!attesaEsame },
              { id: 'salute-formati', icona: '🎞️', titolo: 'Da convertire', quanti: nonRiproducibili.length, tono: 'avviso' },
              { id: 'salute-riconoscere', icona: '❓', titolo: 'Da riconoscere', quanti: nonRiconosciuti.length, tono: 'avviso' },
              { id: 'salute-doppioni', icona: '👯', titolo: 'Doppioni', quanti: doppi.length, tono: 'avviso' },
              { id: 'salute-sottotitoli', icona: '💬', titolo: 'Senza italiano', quanti: senzaIt.length, tono: 'avviso', inAttesa: !!attesaEsame },
              { id: 'salute-episodi', icona: '📺', titolo: 'Episodi mancanti', quanti: buchi.length, tono: 'avviso', inAttesa: buchi.length === 0 && serieSenzaRisposta > 0 },
              { id: 'salute-spazio', icona: '💾', titolo: 'Fare spazio', quanti: liberabili.length, tono: 'occasione', inAttesa: titoli === null, nota: daLiberareTotale > 0 ? dimensione(daLiberareTotale) : null },
              { id: 'salute-righe', icona: '🧹', titolo: 'Righe di file spariti', quanti: righe.orfane?.length ?? 0, tono: 'occasione', inAttesa: righe.orfane === null },
            ]}
          />
          <p className="text-sm text-zinc-400">
            {tutti.length === 1 ? 'Un video' : `${tutti.length} video`} controllati.{' '}
            <button type="button" className="text-projector hover:underline" onClick={esame.rifai} disabled={esame.inCorso}>
              ↻ Ricontrolla
            </button>
          </p>

          <SezioneSalute
            id="salute-rotti"
            tono="grave"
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
            id="salute-formati"
            tono="avviso"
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
            id="salute-riconoscere"
            tono="avviso"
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
            id="salute-doppioni"
            tono="avviso"
            icona="👯"
            titolo="Doppioni"
            spiegazione="Lo stesso film, o lo stesso episodio, in più file: occupano spazio due volte. In cima la versione migliore (4K prima di HD, poi la più grande): di solito è quella da tenere."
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
                        {bollinoQualita(qualitaDaNome(v.name)) && (
                          <span className="mr-1.5 rounded border border-zinc-600 px-1 text-[10px] font-semibold text-zinc-200">{bollinoQualita(qualitaDaNome(v.name))}</span>
                        )}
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
            id="salute-sottotitoli"
            tono="avviso"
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
            id="salute-episodi"
            tono="avviso"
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

          <SezioneSalute
            id="salute-spazio"
            tono="occasione"
            icona="💾"
            titolo="Fare spazio sul disco"
            spiegazione="Ciò che hai finito da tempo e che non è fra i preferiti, i voti da 4 stelle in su o i «da rivedere»; una serie solo se l’hai vista tutta. Dal più pesante: decidi tu, uno per uno."
            tuttoBene="Niente da togliere: o è recente, o ti è piaciuto"
            voci={liberabili}
            attesa={titoli === null ? 'Leggo l’archivio…' : null}
            chiave={(l) => l.chiave}
            sopra={
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-zinc-400">Finiti da più di</span>
                {PERIODI.map((p) => (
                  <button
                    key={p.mesi}
                    type="button"
                    aria-pressed={mesi === p.mesi}
                    onClick={() => setMesi(p.mesi)}
                    className={`rounded-full px-3 py-0.5 transition ${mesi === p.mesi ? 'bg-projector text-theatre-950' : 'bg-theatre-800 text-zinc-300 hover:bg-theatre-700'}`}
                  >
                    {p.label}
                  </button>
                ))}
                {daLiberareTotale > 0 && (
                  <span role="status" className="ml-auto font-medium text-sky-300">
                    Potresti liberare {dimensione(daLiberareTotale)}
                  </span>
                )}
              </div>
            }
          >
            {(l) => (
              <>
                <span className="min-w-0">
                  <span className="block truncate text-zinc-100">{l.titolo}</span>
                  <span className="text-xs text-zinc-500">
                    {quando(l.vistoIl)} · {l.file.length === 1 ? dove(l.file[0]) : `${l.file.length} file`}
                  </span>
                </span>
                <span className="ml-auto mr-2 font-medium tabular-nums text-zinc-200">{dimensione(l.byte)}</span>
                {l.file.every((v) => eLocale(v.id)) ? (
                  <button type="button" className="btn-ghost px-3 py-1" disabled={cancellando !== null} onClick={() => void cancella(l.file, l.titolo)} aria-label={`Cancella dal disco «${l.titolo}»`}>
                    {cancellando === l.titolo ? 'Cancello…' : '🗑 Cancella dal disco'}
                  </button>
                ) : (
                  <span className="text-xs text-zinc-500">Si cancella dal PC del server</span>
                )}
              </>
            )}
          </SezioneSalute>

          <RigheDimenticabili {...righe} />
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
