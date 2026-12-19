import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { EmptyState, ErrorState } from '../components/States'
import { GRIGLIA_VIDEOTECA, ScheletroLocandine, ScheletroRighe } from '../components/Scheletri'
import { logFailure } from '../lib/logFailure'
import { useAuth } from '../lib/auth'
import { usePersistedState } from '../lib/usePersistedState'
import { posterUrl } from '../lib/tmdb'
import { getCachedFacts } from '../lib/titleFactsCache'
import { filtraVideoteca, generiPresenti, ordinaVideoteca, sigla, type GruppoSerie, type OrdineVideoteca, type RigaVideoteca } from '../lib/videoteca'
import SerieVideoteca from '../components/SerieVideoteca'
import SagaVideoteca from '../components/SagaVideoteca'
import ElencoVideoteca from '../components/ElencoVideoteca'
import FilmVideoteca from '../components/FilmVideoteca'
import ModaliSaghe, { type SagaInModifica } from '../components/ModaliSaghe'
import ElencoSulDispositivo from '../components/ElencoSulDispositivo'
import VideotecaDaCollegare from '../components/VideotecaDaCollegare'
import SchedeVideoteca from '../components/SchedeVideoteca'
import FiltriVideoteca from '../components/FiltriVideoteca'
import { raccolteUtente } from '../lib/lists'
import { copertinaUrl, type Raccolta } from '../lib/raccolte'
import Modal from '../components/Modal'
import SceltaTitolo from '../components/SceltaTitolo'
import { abbinaAMano, senzaEpisodio, voceVuota } from '../lib/riconoscimento'
import { filmDaCercare } from '../lib/sottotitoli'
import type { MediaItem } from '../lib/types'
import { dimenticaVideoteca } from '../lib/useVideoteca'
import { eliminaFilm } from '../lib/filmOffline'
import { CARTELLA_CIAK, schedeCategorie, type VideoFile } from '../lib/fileVideo'
import { etichettaCopia } from '../lib/offlineCache'
import { leggiJellyfin } from '../lib/jellyfin'
import CollegaJellyfin from '../components/CollegaJellyfin'
import AzioniVideoteca from '../components/AzioniVideoteca'
import { daRiconoscere, doppioni } from '../lib/saluteVideoteca'
import { dimenticaRitorno, leggiVistaVideoteca } from '../lib/viaggioCineteca'
import { eLocale } from '../lib/filmLocali'
import { cancellabileDalDisco, cancellaDalDisco } from '../lib/cartellaLocale'
import { EpisodiTrovati } from '../components/EpisodiTrovati'
import { separaRisultati } from '../lib/ricercaVideoteca'
import { componiVideoteca, titoliPerScheda, type FilmDellElenco } from '../lib/elencoVideoteca'
import { custodieDaVideoteca, type Custodia } from '../lib/negozio'
import { statoFilm } from '../lib/negozioCustodie'
import { codaDiDischi, daDoveCominciare, statoPerLettore, type FilmInCoda } from '../lib/maratona'
import { vocePerGriglia, schedaDellaSerie } from '../lib/grigliaVideoteca'
import { GrigliaVideoteca } from '../components/GrigliaVideoteca'
import VetrinaVideoteca from '../components/VetrinaVideoteca'
import FilePerGenere from '../components/FilePerGenere'
import { useElencoVideoteca } from '../lib/useElencoVideoteca'
import RiprovaRiconoscimento from '../components/RiprovaRiconoscimento'
import { useInfoTitoli } from '../lib/useInfoTitoli'
import { useSulDispositivo } from '../lib/useSulDispositivo'
import { eliminaDalDispositivo } from '../lib/eliminaDalDispositivo'
import { useSerieInCiak } from '../lib/useSerieInCiak'
import { useGruppiAperti } from '../lib/useGruppiAperti'

// La videoteca: i video della cartella collegata del PC e del server di casa,
// divisi in schede (le cartelle di primo livello), con le serie raccolte in
// stagioni e i film della stessa saga insieme. L'elenco lo carica
// useElencoVideoteca; qui si sceglie cosa mostrare e come.
export default function StreamingPage() {
  const navigate = useNavigate()
  // Tornando dal lettore dopo una cancellazione: lo si dice, perché l'elenco
  // senza quel titolo non spiega da solo dov'è finito.
  const cancellatoDalLettore = (useLocation().state as { cancellato?: string } | null)?.cancellato ?? null
  // Cancellando una serie o una saga da qui: lo stesso avviso del lettore.
  const [cancellatoQui, setCancellatoQui] = useState<string | null>(null)
  const cancellato = cancellatoQui ?? cancellatoDalLettore
  // Chi ha scelto la cineteca ci ritorna: la videoteca si riapre nella vista
  // dell'ultima volta. Non se dal lettore arriva l'avviso di una cancellazione:
  // va letto qui.
  useEffect(() => {
    if (!cancellatoDalLettore && leggiVistaVideoteca() === 'cineteca') navigate('/streaming/cineteca', { replace: true })
    // Restando nell'elenco, un film aperto da qui torna qui, non alla cineteca.
    else dimenticaRitorno()
  }, [cancellatoDalLettore, navigate])
  const [cancellando, setCancellando] = useState<string | null>(null)
  const { user } = useAuth()
  const elenco = useElencoVideoteca(user)
  const { archivio, setArchivio, video, nascosti, extra, copiaDel, caricato, caricando, errore, setErrore, carica, cartella } = elenco
  const collegato = elenco.casaCollegata || cartella !== null
  const [moduloCasa, setModuloCasa] = useState(false)
  // La scheda scelta (una cartella di primo livello), ricordata fra un'apertura
  // e l'altra. '*' = tutto.
  const [scheda, setScheda] = usePersistedState<string>('ciak:videoteca-scheda', '*')
  // Ricerca, ordine e genere: l'ordine si ricorda, gli altri due no (riaprendo
  // la videoteca la si vuole vedere tutta).
  const [query, setQuery] = useState('')
  const [ordine, setOrdine] = usePersistedState<OrdineVideoteca>('ciak:videoteca-ordine', 'titolo')
  const [genere, setGenere] = useState<number | null>(null)
  const [soloDaSistemare, setSoloDaSistemare] = useState(false)
  // Le serie aperte, per nome di cartella: la chiave della serie cambia quando
  // viene riconosciuta, e la lista aperta si richiudeva da sola.
  const [serieAperte, impostaSerie] = useGruppiAperti()
  const [sagheAperte, impostaSaga] = useGruppiAperti()
  // Locandine (la parete) o righe (l'elenco di prima): si ricorda.
  const [forma, setForma] = usePersistedState<'griglia' | 'generi' | 'lista'>('ciak:videoteca-forma', 'griglia')
  // La serie o la saga aperta dalla griglia, nella sua finestra.
  const [dettagli, setDettagli] = useState<string | null>(null)
  // «Scegli il titolo» dalla videoteca: per una serie intera o per un film.
  const [scelta, setScelta] = useState<{ nome: string; ricerca: string; video: VideoFile[] } | null>(null)
  // Dopo «Scegli il titolo»: i file che sono della serie ma non dicono che episodio sono.
  const [senzaNumero, setSenzaNumero] = useState<string | null>(null)
  const { info: infoTitoli, nomiGeneri } = useInfoTitoli(archivio)
  // I fatti del catalogo in cache, letti una volta per tutto l'elenco.
  const fatti = useMemo(() => getCachedFacts([...archivio.values()].flatMap((v) => (v.tmdb_id && v.media_type ? [`${v.media_type}-${v.tmdb_id}`] : []))), [archivio])
  // Le «Mie liste», che qui diventano raccolte: cartelle coi titoli della videoteca.
  const [raccolte, setRaccolte] = useState<Raccolta[]>([])
  // La saga fatta a mano di cui si sta scegliendo la copertina, e quella che si
  // sta creando o cambiando (vedi ModaliSaghe).
  const [copertinaDi, setCopertinaDi] = useState<string | null>(null)
  const [inModifica, setInModifica] = useState<SagaInModifica | null>(null)
  const { offline, offlineLetto, senzaRete, spazioUsato, scaricati } = useSulDispositivo()
  const inCiak = useSerieInCiak({ video, archivio, vistiNelDiario: elenco.vistiNelDiario, offline, offlineLetto, scaricati, letture: elenco.letture })

  const caricaRaccolte = useCallback(async () => {
    if (!user) return
    setRaccolte(await raccolteUtente(user.id))
  }, [user])
  useEffect(() => {
    void caricaRaccolte().catch(logFailure('Raccolte della videoteca (le Mie liste)'))
  }, [caricaRaccolte])

  async function casaCollegataOra() {
    setModuloCasa(false)
    await elenco.casaPronta()
  }

  async function abbina(item: MediaItem) {
    if (!user || !scelta) return
    try {
      const salvati = await abbinaAMano(user.id, scelta.video, item)
      setArchivio((prima) => {
        const dopo = new Map(prima)
        for (const [id, campi] of salvati) dopo.set(id, { ...(prima.get(id) ?? voceVuota(id)), ...campi })
        return dopo
      })
      // Le schede dei titoli e la Sala devono vedere subito il nuovo «Guarda».
      dimenticaVideoteca()
      const quanti = senzaEpisodio(salvati)
      setSenzaNumero(
        quanti === 0
          ? null
          : `${quanti === 1 ? `«${scelta.nome}» ora è` : `${quanti} file ora sono`} di «${item.title}», ma il nome del file non dice che episodio è: resta fra gli «Altri episodi». Rinominalo con stagione ed episodio (per esempio S01E01) e premi «Aggiorna».`,
      )
      setScelta(null)
    } catch (e) {
      setErrore((e as Error).message)
      setScelta(null)
    }
  }

  // Una serie o una saga intera cancellata dal disco, coi sottotitoli, le
  // lingue dell'audio e le cartelle rimaste vuote. Non passa dal Cestino di
  // Windows: la conferma lo dice. Le copie salvate in Ciak vanno con lei.
  async function cancellaGruppo(chiave: string, nome: string, tutti: VideoFile[]) {
    // Sul server di casa i file si cancellano dal PC: Ciak li legge soltanto.
    const video = tutti.filter((v) => eLocale(v.id))
    if (video.length === 0) {
      setErrore(`«${nome}» sta sul server di casa: si cancella dal PC (Esplora file), poi premi «Aggiorna».`)
      return
    }
    if (!cancellabileDalDisco()) {
      setErrore(
        'Questo browser lascia solo leggere i file: per cancellarli dal disco apri Ciak con Chrome o Edge, oppure cancellali da Esplora file e premi «Aggiorna».',
      )
      return
    }
    const quanti = video.length === 1 ? '1 file' : `${video.length} file`
    if (!window.confirm(`Vuoi cancellare «${nome}» dal disco?\nSono ${quanti}, coi loro sottotitoli, nella cartella «${cartella}». Non finiscono nel Cestino: non si recuperano.`)) return
    setErrore(null)
    setCancellando(chiave)
    try {
      await cancellaDalDisco(video.map((v) => v.id))
      for (const v of video) {
        if (scaricati.has(v.id)) await eliminaFilm(v.id).catch(logFailure('Eliminazione del film salvato in Ciak'))
      }
      setCancellatoQui(nome)
      dimenticaVideoteca()
      await carica()
    } catch (e) {
      setErrore(`Cancellazione di «${nome}» non riuscita: ${e instanceof Error ? e.message : 'errore sconosciuto'}`)
      logFailure('Cancellazione di una serie o saga dal disco')(e)
    } finally {
      setCancellando(null)
    }
  }

  // Le schede della videoteca e i video della scheda scelta. Una scheda che non
  // esiste più (cartella rinominata o svuotata) torna a «Tutto».
  // Il numero di ogni scheda conta i titoli (una serie, non i suoi episodi).
  const schede = useMemo(() => {
    const titoli = titoliPerScheda(video, archivio)
    return schedeCategorie(video).map((c) => ({ ...c, video: c.quanti, quanti: titoli.get(c.cartella) ?? c.quanti }))
  }, [video, archivio])
  const schedaValida = scheda === '*' || schede.some((c) => (c.cartella ?? '') === scheda) ? scheda : '*'
  // La ricerca filtra le righe già composte senza ricostruire serie e saghe a ogni tasto.
  const composta = useMemo(() => {
    const mostrati = schedaValida === '*' ? video : video.filter((v) => (v.categoria ?? '') === schedaValida)
    return componiVideoteca(mostrati, archivio, infoTitoli, raccolte, elenco.vistiNelDiario)
  }, [video, schedaValida, archivio, infoTitoli, raccolte, elenco.vistiNelDiario])
  const { infoDi, videoPerId, filmPerId, chiaveTitolo, serie, saghe, voci } = composta
  const righe = useMemo(() => voci.map((f) => f.riga), [voci])
  const videoDi = useMemo(() => new Map(voci.map((f) => [f.riga.id, f.video])), [voci])
  const generiScheda = useMemo(() => generiPresenti(righe, nomiGeneri), [righe, nomiGeneri])
  // Un genere che in questa scheda non c'è (cambiando scheda) vale «tutti».
  const genereValido = genere !== null && generiScheda.some((g) => g.id === genere) ? genere : null
  // Finché i titoli riconosciuti non sono arrivati, ogni file sembrerebbe da sistemare.
  const pronto = elenco.archivioPronto
  const quantiDaSistemare = pronto ? righe.filter((r) => r.daSistemare).length : 0
  // Il numero sulla «Salute»: ciò che si sa senza leggere i file (quelli rotti
  // e i sottotitoli li controlla la pagina, file per file).
  const nonRiconosciuti = useMemo(() => pronto ? daRiconoscere(video, archivio).length : 0, [pronto, video, archivio])
  const duplicati = useMemo(() => pronto ? doppioni(video, archivio).length : 0, [pronto, video, archivio])
  const problemiNoti = nonRiconosciuti + duplicati + elenco.nonRiproducibili.length
  // Sistemato l'ultimo, il filtro si spegne da solo invece di lasciare un elenco vuoto.
  const filtroDaSistemare = soloDaSistemare && quantiDaSistemare > 0
  const { sezioni, episodi } = useMemo(
    () => separaRisultati(ordinaVideoteca(filtraVideoteca(righe, { query, genere: genereValido, daSistemare: filtroDaSistemare }), ordine), serie, query),
    [righe, query, genereValido, filtroDaSistemare, ordine, serie],
  )

  // Le locandine: le custodie della Cineteca, una per riga dell'elenco.
  const custodie = new Map((forma === 'lista' ? [] : custodieDaVideoteca(composta, archivio, undefined, undefined, elenco.miniature)).map((c) => [c.id, c]))
  const vocePer = (c: Custodia) => vocePerGriglia(c, { voce: archivio.get(c.disco.videoId), episodi: serie.get(c.id)?.episodi })
  const apriEpisodio = (serie: string, e: GruppoSerie['episodi'][number]) =>
    navigate(`/streaming/${e.id}`, { state: { titolo: sigla(e) ? `${serie} · ${sigla(e)}` : e.nome, file: e.file } })
  // Il disco di una custodia nel lettore: il film, l'episodio da cui continuare.
  // Un cofanetto (una saga, una cartella di YouTube) porta la coda dei suoi dischi: a video finito parte il prossimo.
  const guarda = (c: Custodia) =>
    navigate(`/streaming/${c.disco.videoId}`, { state: statoPerLettore({ id: c.disco.videoId, titolo: c.disco.titoloLettore, file: c.disco.file }, codaDiDischi(c)) })
  // Un film parte; una serie riconosciuta apre la sua scheda, all'episodio da
  // cui continuare (vedi schedaDellaSerie); una saga, o una serie non
  // riconosciuta, si apre nella sua finestra.
  function apri(c: Custodia) {
    if (c.tipo === 'film') return guarda(c)
    const scheda = schedaDellaSerie(c)
    if (scheda) return navigate(scheda)
    const g = serie.get(c.id)
    if (g) impostaSerie(g.cartella, true)
    setDettagli(c.id)
  }

  const rigaSerie = (gruppo: GruppoSerie) => (
    <SerieVideoteca
      titolo={gruppo.titolo}
      poster={gruppo.posterPath ? (posterUrl(gruppo.posterPath, 'w185') ?? null) : null}
      anno={infoDi(gruppo.tmdb).anno}
      episodi={gruppo.episodi}
      scaricati={scaricati}
      aperta={serieAperte.has(gruppo.cartella)}
      onAperta={(aperta) => impostaSerie(gruppo.cartella, aperta)}
      onApri={(e) => apriEpisodio(gruppo.titolo, e)}
      riconosciuta={!!gruppo.tmdb}
      inAttesa={!pronto}
      tmdbId={gruppo.tmdb.startsWith('tv-') ? Number(gruppo.tmdb.slice(3)) : null}
      onScegliTitolo={() =>
        setScelta({
          nome: gruppo.titolo,
          ricerca: gruppo.titolo,
          video: gruppo.ids.map((id) => videoPerId.get(id) as VideoFile),
        })
      }
      onScegliFile={(e) => {
        const v = videoPerId.get(e.id) as VideoFile
        setScelta({ nome: e.nome, ricerca: filmDaCercare(v.name, v.cartella, v.serie ?? null).titolo, video: [v] })
      }}
      onCancella={() => void cancellaGruppo(gruppo.chiave, gruppo.titolo, gruppo.ids.map((id) => videoPerId.get(id) as VideoFile))}
      cancellando={cancellando === gruppo.chiave}
      inCiak={inCiak.rigaDi(gruppo)}
      onSegnaVisto={gruppo.tmdb.startsWith('tv-') ? (e, visto) => void elenco.segnaEpisodio({ tvId: Number(gruppo.tmdb.slice(3)), titolo: gruppo.titolo }, e, visto) : undefined}
    />
  )

  // Quanto dura un film: dal lettore, se l'ha già aperto, o dai fatti del
  // catalogo in cache (le Statistiche e la Cineteca li hanno già chiesti).
  const durataDi = (id: string) => {
    const voce = archivio.get(id)
    if (voce?.durata) return Math.round(voce.durata / 60)
    const chiave = voce?.tmdb_id && voce.media_type ? `${voce.media_type}-${voce.tmdb_id}` : null
    return chiave ? (fatti.get(chiave)?.runtime ?? null) : null
  }

  // In una saga il film porta con sé la coda della saga: finito, parte il successivo.
  const rigaFilm = (v: VideoFile, riga: RigaVideoteca, coda?: FilmInCoda[]) => (
    <FilmVideoteca
      video={v}
      voce={archivio.get(v.id)}
      nome={riga.nome}
      anno={riga.anno}
      durata={durataDi(v.id)}
      genere={riga.generi.map((g) => nomiGeneri.get(g)).find(Boolean) ?? null}
      scaricato={scaricati.has(v.id)}
      miniatura={elenco.miniature.get(v.id) ?? null}
      inAttesa={!pronto}
      onApri={() => navigate(`/streaming/${v.id}`, { state: statoPerLettore({ id: v.id, titolo: riga.nome, file: v.name }, coda) })}
      onScegli={() => setScelta({ nome: riga.nome, ricerca: filmDaCercare(v.name, v.cartella, v.serie ?? null).titolo, video: [v] })}
    />
  )

  const rigaSaga = (chiave: string, sempreAperta = false) => {
    const saga = saghe.get(chiave)
    if (!saga) return null
    const suoi = saga.ids.map((id) => filmPerId.get(id) as FilmDellElenco)
    const anni = suoi.map((f) => f.riga.anno).filter((a): a is string => !!a)
    const primaLocandina = suoi.map((f) => archivio.get(f.video.id)?.poster_path).find((p): p is string => !!p) ?? null
    const listaId = saga.saga.listaId
    const coda = suoi.map((f) => ({ id: f.video.id, titolo: f.riga.nome, file: f.video.name }))
    const primo = daDoveCominciare(coda, (id) => statoFilm(archivio.get(id)))
    return (
      <SagaVideoteca
        nome={saga.saga.name}
        poster={
          // Fatta a mano: la copertina scelta, se no la locandina del primo film.
          // Dalla cartella: la locandina del primo film riconosciuto.
          listaId
            ? (copertinaUrl(saga.saga.copertina ?? null, 'w780') ?? posterUrl(primaLocandina, 'w185'))
            : saga.saga.youtube
              ? (suoi.map((f) => elenco.miniature.get(f.video.id)).find((u) => !!u) ?? null)
              : saga.saga.daCartella
              ? posterUrl(primaLocandina, 'w185')
              : posterUrl(saga.saga.posterPath, 'w185')
        }
        azioni={
          // Una saga fatta dalla cartella non ha una saga di TMDB da modificare.
          saga.saga.daCartella || saga.saga.parti ? null : !listaId ? (
            // Una saga di TMDB: modificandola diventa tua, al suo posto.
            <button
              type="button"
              onClick={() =>
                setInModifica({
                  listaId: null,
                  daTmdb: {
                    id: Number(saga.chiave.slice('saga-'.length)),
                    nome: saga.saga.name,
                    chiavi: new Set(suoi.flatMap((f) => chiaveTitolo(f.riga.id) ?? [])),
                  },
                })
              }
              className="text-xs text-zinc-400 transition hover:text-projector"
            >
              ✎ Modifica la saga
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setInModifica({ listaId })} className="text-xs text-zinc-400 transition hover:text-projector">
                ✎ Modifica la saga
              </button>
              <button type="button" onClick={() => setCopertinaDi(listaId)} className="text-xs text-zinc-400 transition hover:text-projector">
                🖼️ Cambia copertina
              </button>
            </>
          )
        }
        parti={saga.saga.parti}
        youtube={saga.saga.youtube}
        daSistemare={suoi.filter((f) => f.riga.daSistemare).length}
        onMaratona={primo && coda.length > 1 ? () => navigate(`/streaming/${primo.id}`, { state: statoPerLettore(primo, coda) }) : undefined}
        quanti={suoi.length}
        visti={suoi.filter((f) => !!archivio.get(f.video.id)?.visto_il).length}
        anni={anni.length === 0 ? null : anni[0] === anni[anni.length - 1] ? anni[0] : `${anni[0]}–${anni[anni.length - 1]}`}
        apertaSempre={sempreAperta || query.trim() !== ''}
        aperta={sagheAperte.has(chiave)}
        onAperta={(aperta) => impostaSaga(chiave, aperta)}
        onCancella={() => void cancellaGruppo(saga.chiave, saga.saga.name, suoi.map((f) => f.video))}
        cancellando={cancellando === saga.chiave}
      >
        {suoi.map((f) => (
          <li key={f.video.id}>{rigaFilm(f.video, f.riga, coda)}</li>
        ))}
      </SagaVideoteca>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="I tuoi film e le tue serie"
        title="La mia videoteca"
        subtitle="Film, serie, anime e cartoni della cartella collegata del PC, quelli che apri dal dispositivo e quelli salvati in Ciak, col lettore di Ciak."
        subtitleSoloGrande
      >
        <AzioniVideoteca
          conVista={video.length > 0}
          collegato={collegato}
          cartella={cartella}
          cartellaDaRiaprire={elenco.cartellaDaRiaprire}
          onCartellaPronta={() => void elenco.cartellaPronta()}
          onErrore={setErrore}
          onAggiorna={() => void elenco.aggiorna()}
          aggiornando={caricando || elenco.scansione !== null}
          onScollegaCartella={() => void elenco.scollegaLaCartella()}
          casaCollegata={elenco.casaCollegata}
          urlCasa={leggiJellyfin()?.url}
          onScollegaCasa={elenco.scollegaCasa}
          onServerCasa={moduloCasa ? null : () => setModuloCasa(true)}
          problemi={problemiNoti}
        />
      </PageHeader>

      {errore && <ErrorState title="Qualcosa è andato storto" message={errore} />}
      {moduloCasa && collegato && (
        <section className="mb-6 rounded-2xl border border-theatre-800 bg-theatre-900/40 p-6">
          <h2 className="mb-1 text-center text-lg font-semibold text-zinc-100">Il server di casa</h2>
          <p className="mb-4 text-center text-sm text-zinc-400">I film del disco attaccato al PC, attraverso Jellyfin: compaiono qui insieme a quelli della cartella.</p>
          <CollegaJellyfin onCollegato={() => void casaCollegataOra()} onAnnulla={() => setModuloCasa(false)} />
        </section>
      )}
      {senzaNumero && (
        <p role="status" className="mb-6 rounded-xl border border-theatre-800 bg-theatre-900/40 px-4 py-3 text-sm text-zinc-300">
          ℹ️ {senzaNumero}
        </p>
      )}
      {cancellato && (
        <p role="status" className="mb-6 rounded-xl border border-theatre-800 bg-theatre-900/40 px-4 py-3 text-sm text-zinc-300">
          🗑 «{cancellato}» è stato cancellato dal disco.
        </p>
      )}

      {offline.length > 0 && (
        <ElencoSulDispositivo
          film={offline}
          spazioUsato={spazioUsato}
          onApri={(f) => navigate(`/streaming/${f.id}`, { state: { titolo: f.titolo, file: f.file } })}
          onElimina={(copie, serieIntera) =>
            void eliminaDalDispositivo(copie, { serieIntera }).then(({ falliti }) => {
              if (falliti > 0) setErrore(`${falliti} copie su ${copie.length} non si sono tolte: riprova.`)
            })
          }
        />
      )}

      {senzaRete ? (
        <EmptyState
          title="Sei offline"
          message={
            offline.some((f) => f.stato === 'completo')
              ? 'Puoi guardare i film scaricati sul dispositivo. Gli altri tornano quando torna la rete.'
              : 'Non hai film scaricati sul dispositivo. Quando torni online, apri un film e premi «Scarica per l’offline».'
          }
          icon="📴"
        />
      ) : !collegato ? (
        <VideotecaDaCollegare
          onCartellaPronta={() => void elenco.cartellaPronta()}
          onErrore={setErrore}
          moduloCasa={moduloCasa}
          onModuloCasa={setModuloCasa}
          onCasaCollegata={() => void casaCollegataOra()}
        />
      ) : caricando && !caricato && copiaDel === null ? (
        // La forma che si è scelta: la parete di locandine o le righe.
        forma !== 'lista' ? <ScheletroLocandine griglia={GRIGLIA_VIDEOTECA} quante={12} /> : <ScheletroRighe quante={6} />
      ) : caricato && video.length === 0 ? (
        <EmptyState
          title={nascosti > 0 ? 'Nessun film in MP4' : `La cartella «${CARTELLA_CIAK}» è vuota`}
          message={
            nascosti > 0
              ? `Ci sono ${nascosti} video in altri formati (MKV, AVI…): convertili in MP4 con prepara-ciak e premi «Aggiorna».`
              : `Non ho trovato video nella cartella «${cartella ?? CARTELLA_CIAK}». Mettici dentro le cartelle FILM, SERIE TV, ANIME (diventano le schede) e premi «Aggiorna».`
          }
          icon="🎞️"
        />
      ) : (
        <>
          {schede.length >= 2 && <SchedeVideoteca schede={schede} totale={schede.reduce((n, c) => n + c.quanti, 0)} video={video.length} scelta={schedaValida} onScegli={setScheda} />}
          {/* Sul telefono no: lo dice la Salute, e qui spingeva giù le locandine. */}
          {nascosti > 0 && (
            <p className="mb-3 hidden text-sm text-zinc-500 sm:block">
              {nascosti === 1 ? '1 video in un altro formato (MKV, AVI…) è nascosto' : `${nascosti} video in altri formati (MKV, AVI…) sono nascosti`}
              : Ciak riproduce gli MP4. Convertili con prepara-ciak e premi «Aggiorna».
            </p>
          )}
          {elenco.scansione && (
            <p role="status" className="mb-3 text-sm text-zinc-400">
              🔎 Il server di casa cerca i file nuovi
              {elenco.scansione.percentuale !== null ? ` (${Math.round(elenco.scansione.percentuale)}%)` : ''}…
            </p>
          )}
          {copiaDel !== null && (
            // Un elenco vecchio senza dirlo farebbe cercare un film appena caricato.
            <p role="status" className="mb-3 text-sm text-zinc-500">
              🔄 Copia dell’elenco {etichettaCopia(copiaDel)}: {caricando ? 'la aggiorno dalla cartella…' : 'premi «Aggiorna» per rileggere la cartella.'}
            </p>
          )}
          {extra > 0 && (
            <p className="mb-3 hidden text-sm text-zinc-500 sm:block">
              {extra === 1 ? '1 extra (featurette, trailer, anteprime…) non è in elenco' : `${extra} extra (featurette, trailer, anteprime…) non sono in elenco`}
              : sono extra dei film o scarti delle release (anteprime, promo), non titoli da guardare.
            </p>
          )}
          <FiltriVideoteca
            query={query}
            onQuery={setQuery}
            ordine={ordine}
            onOrdine={setOrdine}
            generi={generiScheda}
            genere={genereValido}
            onGenere={setGenere}
            daSistemare={quantiDaSistemare}
            soloDaSistemare={filtroDaSistemare}
            onSoloDaSistemare={() => setSoloDaSistemare((s) => !s)}
            onCreaSaga={composta.filmPerSaga.length > 0 ? () => setInModifica({ listaId: null }) : null}
            mostrati={sezioni.reduce((n, s) => n + s.righe.length, 0)}
            episodi={episodi.length}
            totale={righe.length}
          />
          {filtroDaSistemare && (
            <p className="mb-3 text-sm text-zinc-500">
              Titoli che Ciak non ha riconosciuto, senza copertina o con episodi che non sa dove mettere. Per un film premi ✎ (anche accanto a un file fra gli «Altri episodi»); per
              una serie aprila e premi «Scegli il titolo».
              <RiprovaRiconoscimento quanti={nonRiconosciuti} riprovando={elenco.riprovando} onRiprova={elenco.riprovaRiconoscimento} />
            </p>
          )}
          <div role="group" aria-label="Come mostrare la videoteca" className="mb-3 flex justify-end gap-1 text-sm">
            {(['griglia', 'generi', 'lista'] as const).map((f) => (
              <button key={f} type="button" aria-pressed={forma === f} onClick={() => setForma(f)} className={`rounded-lg px-3 py-1 transition ${forma === f ? 'bg-theatre-800 text-projector' : 'text-zinc-400 hover:text-zinc-100'}`}>
                {f === 'griglia' ? '▦ Locandine' : f === 'generi' ? '▤ Generi' : '≡ Righe'}
              </button>
            ))}
          </div>
          {!sezioni.length && !episodi.length && (
            <EmptyState title="Nessun titolo" message="Nessun video corrisponde alla ricerca o al genere scelto." icon="🔍" />
          )}
          {sezioni.map(({ nome, righe: elencoMostrato }) => {
            const vociMostrate = forma === 'lista' ? [] : elencoMostrato.flatMap((riga) => (custodie.has(riga.id) ? [vocePer(custodie.get(riga.id) as Custodia)] : []))
            return <div key={nome}>
              {nome && <h2 className="mb-3 mt-6 font-display text-xl text-zinc-100">{nome}</h2>}
              {forma !== 'lista' ? (
                  <>
                    {/* La vetrina solo sulla parete intera: cercando o filtrando si vuole l'elenco. */}
                    {!query.trim() && genereValido === null && !filtroDaSistemare && (
                      <>
                        <VetrinaVideoteca
                          custodie={[...custodie.values()]}
                          userId={user?.id ?? null}
                          nomiGeneri={nomiGeneri}
                          vocePer={vocePer}
                          onGuarda={guarda}
                          onSegnaVisto={(c) => void elenco.segnaFilmVisto(c.disco.videoId)}
                        />
                        <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">Tutta la videoteca</h2>
                      </>
                    )}
                    {/* Per genere si sfoglia; scelto un genere (anche da «Vedi tutti») c'è la parete. */}
                    {forma === 'generi' && genereValido === null ? (
                      <FilePerGenere voci={vociMostrate} nomiGeneri={nomiGeneri} onApri={apri} onTutti={setGenere} />
                    ) : (
                      <GrigliaVideoteca voci={vociMostrate} onApri={apri} />
                    )}
                  </>
                ) : (
                  <ElencoVideoteca righe={elencoMostrato}>
                    {(riga) => {
                      const gruppo = serie.get(riga.id)
                      return gruppo ? rigaSerie(gruppo) : saghe.has(riga.id) ? rigaSaga(riga.id) : rigaFilm(videoDi.get(riga.id) as VideoFile, riga)
                    }}
                  </ElencoVideoteca>
              )}
            </div>
          })}
          <EpisodiTrovati key={query} episodi={episodi} onApri={apriEpisodio} />
        </>
      )}

      <ModaliSaghe
        userId={user?.id ?? null}
        inModifica={inModifica}
        onChiudiModifica={() => setInModifica(null)}
        copertinaDi={copertinaDi}
        onChiudiCopertina={() => setCopertinaDi(null)}
        raccolte={raccolte}
        onCopertina={(listId, copertina) => setRaccolte((prima) => prima.map((r) => (r.id === listId ? { ...r, copertina } : r)))}
        ricaricaRaccolte={caricaRaccolte}
        composta={composta}
        archivio={archivio}
        onErrore={setErrore}
      />
      {dettagli && (serie.has(dettagli) || saghe.has(dettagli)) && (
        <Modal title={serie.get(dettagli)?.titolo ?? saghe.get(dettagli)?.saga.name ?? ''} onClose={() => setDettagli(null)} largo>
          <ul className="divide-y divide-theatre-800 rounded-2xl border border-theatre-800 bg-theatre-900/40">
            <li>{serie.has(dettagli) ? rigaSerie(serie.get(dettagli) as GruppoSerie) : rigaSaga(dettagli, true)}</li>
          </ul>
        </Modal>
      )}
      {scelta && (
        <Modal title={`Che titolo è «${scelta.nome}»?`} onClose={() => setScelta(null)}>
          <p className="mb-3 text-sm text-zinc-400">
            {scelta.video.length > 1
              ? `Vale per tutti i ${scelta.video.length} file: ognuno tiene stagione ed episodio del suo nome.`
              : 'Cerca il titolo giusto e sceglilo: resta scelto anche dopo «Aggiorna».'}
          </p>
          <SceltaTitolo ricercaIniziale={scelta.ricerca} onScegli={abbina} />
        </Modal>
      )}
    </div>
  )
}
