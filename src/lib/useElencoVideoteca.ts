import { useMiniatureYoutube } from './useMiniatureYoutube'
import { eYoutube } from './youtube'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useProfiloBambini, useEtaTitoli } from './useProfiloBambini'
import { adatto } from './profiloBambini'
import type { User } from '@supabase/auth-js'
import { logFailure } from './logFailure'
import { senzaExtra, soloRiproducibili, type VideoFile } from './fileVideo'
import { copiaArchivio, copiaVideoteca, salvaCopiaArchivio, salvaCopiaVideoteca, useCopieVideoteca } from './copieVideoteca'
import { dimenticaJellyfin, eJellyfin, elencaVideoJellyfin, ErroreJellyfin, EVENTO_JELLYFIN, jellyfinCollegato, scansionaCasa, scollegaJellyfin, segnaScollegatoQui, unisciFonti } from './jellyfin'
import { riprendiDallAccount, togliDallAccount } from './serverCasaAccount'
import { cartellaCollegata, categorieCoperte, elencaVideoCartella, ErroreCartella, EVENTO_CARTELLA, scollegaCartella } from './cartellaLocale'
import { eLocale } from './filmLocali'
import { dimenticaTentativi, riconosciNuovi } from './riconoscimento'
import { elencaStreaming, salvaStreaming, type VoceStreaming } from './streaming'
import { listAllWatchedEpisodes, markEpisode, syncSeriesStatus, unmarkEpisode } from './episodes'
import { contaComeVisto } from './fineVisione'
import { getDetail } from './tmdb'
import { episodioNelDiario, type EpisodioVideoteca } from './videoteca'
import { salvaPresenti } from './videoPresenti'
import type { LetturaVideoteca } from './righeOrfane'
import { dimenticaVideoteca } from './useVideoteca'

// L'elenco della videoteca: i video della cartella collegata del PC e del
// server di casa (Jellyfin), insieme, e il legame di ognuno col suo titolo
// (locandina, «visto», punto di ripresa). Si parte dalla copia dell'ultima
// volta, se c'è, e la si sostituisce appena le fonti rispondono.
export function useElencoVideoteca(user: User | null) {
  // Il legame di ogni file col suo titolo.
  const [archivio, setArchivio] = useState<Map<string, VoceStreaming>>(new Map())
  // Gli episodi spuntati nel diario delle serie: visti anche in videoteca,
  // come nella Sala (vedi raggruppaSerie).
  const [vistiNelDiario, setVistiNelDiario] = useState<Map<string, string>>(new Map())
  // Senza il diario la videoteca resta quella dei soli file: non deve cadere con lui.
  const leggiDiario = useCallback(
    (userId: string) =>
      listAllWatchedEpisodes(userId).catch((e: unknown) => {
        logFailure('Episodi visti per la videoteca')(e)
        return new Map<string, string>()
      }),
    [],
  )
  // Il server di casa (Jellyfin), accanto o al posto della cartella.
  const [casaCollegata, setCasaCollegata] = useState(jellyfinCollegato())
  // Il server di casa sta cercando i file nuovi («Aggiorna»): la percentuale, se la dice.
  const [scansione, setScansione] = useState<{ percentuale: number | null } | null>(null)
  // La cartella del PC collegata (E:\Ciak). Riaprendo il browser ne va ridato
  // il permesso con un clic (`cartellaDaRiaprire`).
  const [cartella, setCartella] = useState(cartellaCollegata())
  const [cartellaDaRiaprire, setCartellaDaRiaprire] = useState(false)
  const [video, setVideo] = useState<VideoFile[]>([])
  const [nascosti, setNascosti] = useState(0)
  // I video in altri formati (MKV, AVI…), che il lettore non apre.
  const [nonRiproducibili, setNonRiproducibili] = useState<VideoFile[]>([])
  const [extra, setExtra] = useState(0)
  // L'elenco mostrato è quello salvato l'ultima volta (quando): la cartella si
  // sta rileggendo in sottofondo. null quando è quello fresco.
  const [copiaDel, setCopiaDel] = useState<string | null>(null)
  const [caricato, setCaricato] = useState(false)
  const [caricando, setCaricando] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  // Quante volte la cartella è stata riletta, titoli compresi: le serie tenute
  // in Ciak copiano gli episodi nuovi a ogni lettura (vedi useSerieInCiak).
  const [letture, setLetture] = useState(0)
  // I titoli riconosciuti sono arrivati (dalla copia o da Supabase). Prima ogni
  // file sembrava «non riconosciuto»: con una cartella di rete di tremila file
  // la Salute ne contava tremila, e l'elenco mostrava quattrocento «da sistemare».
  const [archivioPronto, setArchivioPronto] = useState(false)
  // I titoli si leggono subito, insieme alla cartella e non dopo: rileggerla
  // tutta, da un NAS, richiede tempo. `carica` usa questa stessa lettura.
  const primaLettura = useRef<Promise<[VoceStreaming[], Map<string, string>]> | null>(null)
  const archivioDaCarica = useRef(false)

  // Si parte dall'elenco dell'ultima volta, se c'è: compare subito, invece di
  // una pagina vuota finché la cartella non è stata letta tutta.
  const daCopia = useRef(false)
  // La cartella ha già risposto: la copia arriverebbe tardi, e sarebbe più vecchia.
  const freschi = useRef(false)
  useEffect(() => {
    if (!user || primaLettura.current || (!jellyfinCollegato() && !cartellaCollegata())) return
    const lettura = Promise.all([elencaStreaming(user.id), leggiDiario(user.id)])
    primaLettura.current = lettura
    lettura.then(
      ([voci, diario]) => {
        if (archivioDaCarica.current) return
        setArchivio(new Map(voci.map((v) => [v.drive_file_id, v])))
        setVistiNelDiario(diario)
        setArchivioPronto(true)
      },
      logFailure('Titoli della videoteca, letti in anticipo'),
    )
  }, [user, leggiDiario])

  // Le copie stanno in IndexedDB (vedi copieVideoteca): si aspetta che siano
  // in memoria, una manciata di millisecondi.
  const copie = useCopieVideoteca(user?.id)
  useEffect(() => {
    if (!user || !copie.pronte || daCopia.current || freschi.current || (!jellyfinCollegato() && !cartellaCollegata())) return
    daCopia.current = true
    const copia = copiaVideoteca(user.id)
    if (!copia || copia.dati.length === 0) return
    const archivioSalvato = copiaArchivio(user.id)
    const { visibili: mp4, nascosti: altri, fuori } = soloRiproducibili(copia.dati)
    const { visibili, extra: daParte } = senzaExtra(mp4)
    setVideo((attuali) => (attuali.length > 0 ? attuali : visibili))
    setNascosti(altri)
    setNonRiproducibili(fuori)
    setExtra(daParte)
    if (archivioSalvato) {
      setArchivio((attuale) => (attuale.size > 0 ? attuale : new Map(archivioSalvato.dati.map((v) => [v.drive_file_id, v]))))
      setArchivioPronto(true)
    }
    setCopiaDel(copia.salvatoIl)
  }, [user, copie.pronte])

  // Cosa ha trovato l'ultima lettura fresca, fonte per fonte: dice quali righe
  // di user_streaming sono di file che non ci sono più (vedi righeOrfane).
  // null finché non c'è una lettura fresca con i titoli riconosciuti.
  const [lettura, setLettura] = useState<LetturaVideoteca | null>(null)

  const carica = useCallback(async () => {
    setErrore(null)
    setCaricando(true)
    try {
      // La cartella del PC e il server di casa insieme: uno che non risponde
      // (il PC spento) non deve nascondere l'altro. Prima il server di casa,
      // che è veloce: le categorie che ha già non si rileggono dalla cartella
      // (vedi categorieCoperte). Se non risponde, la cartella si legge tutta.
      const daCasa = jellyfinCollegato()
      const daCartella = cartellaCollegata() !== null
      const [aCasa] = await Promise.allSettled([daCasa ? elencaVideoJellyfin() : Promise.resolve([] as VideoFile[])])
      const salta = aCasa.status === 'fulfilled' ? categorieCoperte(aCasa.value) : new Set<string>()
      const [inCartella] = await Promise.allSettled([daCartella ? elencaVideoCartella({ salta }) : Promise.resolve([] as VideoFile[])])
      if (aCasa.status === 'rejected') {
        // Un token che il server non riconosce più: se un altro dispositivo
        // si è ricollegato, l'account ne ha uno nuovo e si riprova con quello
        // (il cambio fa rileggere, vedi EVENTO_JELLYFIN); se no va ricollegato.
        if (aCasa.reason instanceof ErroreJellyfin && aCasa.reason.sessione) {
          const ripreso = !user ? false : await riprendiDallAccount(user.id).catch((e: unknown) => {
            logFailure('Server di casa dall’account')(e)
            dimenticaJellyfin()
            return false
          })
          if (!ripreso) setCasaCollegata(false)
        }
        logFailure('Elenco del server di casa')(aCasa.reason)
      }
      // Il permesso della cartella da ridare non è un guasto: serve un clic.
      const permessoCartella = inCartella.status === 'rejected' && inCartella.reason instanceof ErroreCartella && inCartella.reason.permesso
      setCartellaDaRiaprire(permessoCartella)
      if (inCartella.status === 'rejected' && !permessoCartella) logFailure('Elenco della cartella collegata')(inCartella.reason)
      const riuscite = (daCasa && aCasa.status === 'fulfilled') || (daCartella && inCartella.status === 'fulfilled')
      const problema = aCasa.status === 'rejected' ? aCasa.reason : inCartella.status === 'rejected' && !permessoCartella ? inCartella.reason : null
      if (!riuscite && problema) throw problema
      // Solo la cartella, in attesa del permesso: resta l'elenco dell'ultima
      // volta, che si guarda appena lo si ridà. I «visto» però si rileggono:
      // dicono quali copie in Ciak togliere, e sul tablet il permesso si
      // ridà solo quando servono gli episodi nuovi.
      if (!riuscite) {
        if (user && permessoCartella) {
          await Promise.all([elencaStreaming(user.id), leggiDiario(user.id)])
            .then(([voci, diario]) => {
              setArchivio(new Map(voci.map((v) => [v.drive_file_id, v])))
              setVistiNelDiario(diario)
              setArchivioPronto(true)
            })
            .catch(logFailure('Titoli della videoteca, con la cartella da riaprire'))
        }
        return
      }
      if (problema) setErrore((problema as Error).message)
      const casa = aCasa.status === 'fulfilled' ? aCasa.value : []
      const sulPc = inCartella.status === 'fulfilled' ? inCartella.value : []
      const esito = { video: unisciFonti(sulPc, casa) }
      // Per i pulsanti «Guarda» del resto dell'app: un file cancellato dalla
      // cartella non deve più portare al lettore.
      salvaPresenti(esito.video.map((v) => v.id))
      const { visibili: mp4, nascosti: altri, fuori } = soloRiproducibili(esito.video)
      const { visibili, extra: daParte } = senzaExtra(mp4)
      setVideo(visibili)
      setNascosti(altri)
      setNonRiproducibili(fuori)
      setExtra(daParte)
      freschi.current = true
      setCaricato(true)
      setCopiaDel(null)
      if (user) void salvaCopiaVideoteca(user.id, esito.video)
      // Locandine e titoli: prima ciò che è già collegato, poi si riconoscono
      // i file nuovi. Best effort: senza, la lista resta quella dei file.
      if (user) {
        try {
          // La prima volta la lettura fatta in anticipo; dopo («Aggiorna») una nuova.
          const anticipata = archivioDaCarica.current ? null : primaLettura.current
          archivioDaCarica.current = true
          const leggi = () => Promise.all([elencaStreaming(user.id), leggiDiario(user.id)])
          const [voci, diario] = await (anticipata ? anticipata.catch(leggi) : leggi())
          const noti = new Map(voci.map((v) => [v.drive_file_id, v]))
          setArchivio(noti)
          // Subito, non solo a riconoscimento finito: con migliaia di file dura
          // minuti, e chi chiudeva prima si ritrovava la copia vecchia.
          void salvaCopiaArchivio(user.id, voci)
          setVistiNelDiario(diario)
          setArchivioPronto(true)
          // Quelli di YouTube TMDB non li conosce: cercarli voleva dire abbinarli a un film a caso.
          const riconosciuti = await riconosciNuovi(user.id, visibili.filter((v) => !eYoutube(v)), noti, new Set(esito.video.map((v) => v.id)))
          setArchivio(riconosciuti)
          void salvaCopiaArchivio(user.id, [...riconosciuti.values()])
          dimenticaVideoteca()
          // Le due fonti prima di unirle: dove sono doppie, unisciFonti tiene
          // la copia di casa, ma il file della cartella c'è lo stesso.
          setLettura({
            presenti: new Set([...sulPc, ...casa].map((v) => v.id)),
            casaIntera: daCasa && aCasa.status === 'fulfilled',
            cartellaIntera: daCartella && inCartella.status === 'fulfilled' && salta.size === 0,
          })
        } catch (e) {
          logFailure('Titoli dei film della videoteca')(e)
        }
      }
      setLetture((n) => n + 1)
    } catch (e) {
      setErrore((e as Error).message)
    } finally {
      setCaricando(false)
    }
  }, [user, leggiDiario])

  // «Riprova a riconoscerli»: i file senza titolo (non scelti a mano, non di
  // YouTube) si cercano di nuovo tutti, ora. Sistemarli uno a uno col ✎,
  // dopo aver copiato centinaia di film, era un pomeriggio. Dice quanti ha
  // riconosciuto.
  const [riprovando, setRiprovando] = useState(false)
  const riprovaRiconoscimento = useCallback(async (): Promise<number> => {
    if (!user) return 0
    setRiprovando(true)
    try {
      const daCercare = video.filter((v) => !eYoutube(v))
      const senza = daCercare.filter((v) => !archivio.get(v.id)?.tmdb_id && !archivio.get(v.id)?.abbinato_a_mano)
      dimenticaTentativi(senza.map((v) => v.id))
      const esito = await riconosciNuovi(user.id, daCercare, archivio, new Set(video.map((v) => v.id)))
      setArchivio(esito)
      void salvaCopiaArchivio(user.id, [...esito.values()])
      dimenticaVideoteca()
      return senza.filter((v) => esito.get(v.id)?.tmdb_id).length
    } finally {
      setRiprovando(false)
    }
  }, [user, video, archivio])

  // Già collegati (token ancora valido in questa scheda): elenco subito, senza
  // chiedere di nuovo il permesso.
  useEffect(() => {
    if ((jellyfinCollegato() || cartellaCollegata()) && navigator.onLine) void carica()
  }, [carica])
  // La cartella collegata o tolta (anche da un'altra scheda).
  useEffect(() => {
    const cambiato = () => setCartella(cartellaCollegata())
    window.addEventListener(EVENTO_CARTELLA, cambiato)
    return () => window.removeEventListener(EVENTO_CARTELLA, cambiato)
  }, [])
  // Il server di casa collegato o tolto (anche da un'altra pagina, o preso
  // dall'account dopo il login: allora si rilegge l'elenco).
  useEffect(() => {
    const cambiato = () => {
      const ora = jellyfinCollegato()
      setCasaCollegata(ora)
      if (ora && navigator.onLine) void carica()
    }
    window.addEventListener(EVENTO_JELLYFIN, cambiato)
    return () => window.removeEventListener(EVENTO_JELLYFIN, cambiato)
  }, [carica])

  // La cartella collegata o riaperta (vedi ScegliCartella): si rilegge.
  async function cartellaPronta() {
    setErrore(null)
    setCartella(cartellaCollegata())
    await carica()
  }

  async function scollegaLaCartella() {
    await scollegaCartella().catch(logFailure('Scollegamento della cartella dei film'))
    setCartella(null)
    setCartellaDaRiaprire(false)
    setVideo((attuali) => attuali.filter((v) => !eLocale(v.id)))
  }

  // «✓ Segna come visto» da «Continua a guardare»: un film lasciato a metà che
  // in realtà si è finito altrove. Il punto in cui si era resta.
  async function segnaFilmVisto(videoId: string) {
    if (!user) return
    const campi = { visto_il: new Date().toISOString() }
    const prima = archivio.get(videoId)
    setArchivio((a) => {
      const v = a.get(videoId)
      return v ? new Map(a).set(videoId, { ...v, ...campi }) : a
    })
    try {
      await salvaStreaming(user.id, videoId, campi)
      dimenticaVideoteca()
    } catch (err) {
      if (prima) setArchivio((a) => new Map(a).set(videoId, prima))
      setErrore('Non sono riuscito a segnarlo come visto: riprova.')
      logFailure('Film segnato visto da «Continua a guardare»')(err)
    }
  }

  // Spuntare a mano un episodio dalla videoteca: va nel diario della serie,
  // lo stesso della scheda e della Sala, così le tre dicono la stessa cosa.
  // Togliendo la spunta si azzera anche il «visto» del lettore: altrimenti il
  // file, guardato fino in fondo, resterebbe visto lo stesso.
  async function segnaEpisodio(serie: { tvId: number; titolo: string }, e: EpisodioVideoteca, visto: boolean) {
    if (!user || e.stagione === null || e.episodio === null) return
    const { stagione, episodio } = e
    const chiave = episodioNelDiario(serie.tvId, stagione, episodio)
    const prima = vistiNelDiario
    const dopo = new Map(prima)
    if (visto) dopo.set(chiave, new Date().toISOString())
    else dopo.delete(chiave)
    setVistiNelDiario(dopo)
    try {
      if (visto) await markEpisode(user.id, serie.tvId, stagione, episodio)
      else {
        await unmarkEpisode(user.id, serie.tvId, stagione, episodio)
        const voce = archivio.get(e.id)
        if (voce && (voce.visto_il || contaComeVisto(voce.posizione, voce.durata, voce.secondi_visti ?? 0))) {
          const campi = { visto_il: null, posizione: 0, secondi_visti: 0 }
          await salvaStreaming(user.id, e.id, campi)
          setArchivio((a) => new Map(a).set(e.id, { ...voce, ...campi }))
        }
      }
      dimenticaVideoteca()
    } catch (err) {
      setVistiNelDiario(prima)
      setErrore('Non sono riuscito a segnare l’episodio: riprova.')
      logFailure('Episodio segnato dalla videoteca')(err)
      return
    }
    // La serie passa a «In corso» o «Vista» come dalla sua scheda.
    const prefisso = `${serie.tvId}-`
    const quanti = [...dopo.keys()].filter((k) => k.startsWith(prefisso)).length
    await getDetail('tv', serie.tvId)
      .then((d) =>
        syncSeriesStatus(
          user.id,
          { tmdbId: serie.tvId, title: serie.titolo, posterPath: d.posterPath, genreIds: d.genreIds },
          quanti,
          d.seasons.filter((st) => st.seasonNumber > 0).reduce((n, st) => n + st.episodeCount, 0),
        ),
      )
      .catch(logFailure('Stato della serie dopo un episodio segnato dalla videoteca'))
  }

  // Il pulsante «Aggiorna»: col server di casa prima Jellyfin cerca i file
  // nuovi, poi si rilegge l'elenco. All'apertura della pagina no: si legge e
  // basta, una scansione a ogni visita farebbe lavorare il NAS per niente.
  async function aggiorna() {
    if (jellyfinCollegato()) {
      setScansione({ percentuale: null })
      try {
        await scansionaCasa((percentuale) => setScansione({ percentuale }))
      } catch (e) {
        // Una scansione che non parte non deve impedire di rileggere l'elenco:
        // se il server non risponde lo dirà la lettura.
        logFailure('Scansione delle librerie del server di casa')(e)
      } finally {
        setScansione(null)
      }
    }
    await carica()
  }

  async function casaPronta() {
    setCasaCollegata(true)
    await carica()
  }

  // Scollegare da questo dispositivo lo dimentica qui e basta: gli altri
  // restano collegati, e qui non si ricollega da solo. «Ovunque» toglie
  // l'accesso anche da Jellyfin e dall'account.
  function scollegaCasa(ovunque = false) {
    if (ovunque) {
      scollegaJellyfin()
      if (user) togliDallAccount(user.id).catch(logFailure('Server di casa tolto dall’account'))
    } else {
      dimenticaJellyfin()
      segnaScollegatoQui(true)
    }
    setCasaCollegata(false)
    setVideo((attuali) => attuali.filter((v) => !eJellyfin(v.id)))
  }

  // Il profilo bambini (vedi profiloBambini.ts): della videoteca solo ciò che
  // è adatto all'età. Qui, una volta, così vale per l'elenco, la Cineteca, la
  // valigia e ogni altra pagina che legge la videoteca.
  const profilo = useProfiloBambini()
  const chiaviTitoli = useMemo(
    () => (profilo ? [...archivio.values()].flatMap((v) => (v.tmdb_id && v.media_type ? [`${v.media_type}-${v.tmdb_id}`] : [])) : []),
    [profilo, archivio],
  )
  const eta = useEtaTitoli(chiaviTitoli, !!profilo)
  const videoVisibili = useMemo(() => {
    if (!profilo) return video
    return video.filter((v) => {
      const voce = archivio.get(v.id)
      return !!voce?.tmdb_id && !!voce.media_type && adatto(eta.get(`${voce.media_type}-${voce.tmdb_id}`), profilo.eta)
    })
  }, [profilo, video, archivio, eta])

  // Le copertine dei video di YouTube, dalle miniature accanto.
  const miniature = useMiniatureYoutube(videoVisibili)

  return {
    lettura,
    archivioPronto,
    riprovando,
    riprovaRiconoscimento,
    miniature,
    archivio,
    setArchivio,
    vistiNelDiario,
    segnaEpisodio,
    segnaFilmVisto,
    video: videoVisibili,
    nascosti,
    nonRiproducibili,
    extra,
    copiaDel,
    caricato,
    caricando,
    letture,
    errore,
    setErrore,
    carica,
    aggiorna,
    scansione,
    cartella,
    cartellaDaRiaprire,
    cartellaPronta,
    scollegaLaCartella,
    casaCollegata,
    casaPronta,
    scollegaCasa,
  }
}
