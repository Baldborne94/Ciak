import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  cartelloProssimo,
  PUNTI_VUOTI,
  arrivoSalto,
  codaSiglaRaggiunta,
  DURATA_SIGLA_PREDEFINITA,
  durataDaPunti,
  fineDaCorrezione,
  inSiglaFinale,
  inSiglaEsatta,
  inizioSiglaRaggiunto,
  leggiDurataSigla,
  leggiPuntiSigla,
  leggiSaltaSigle,
  pulsanteSigla,
  salvaPuntiSigla,
  salvaSaltaSigle,
  secondiAllaFine,
  type PuntiSigla,
  type Salto,
  type SaltaSigle,
  conScarto,
  correzioneFine,
} from './sigle'
import { sigleEpisodio, type SigleEpisodio } from './sigleOnline'
import { formattaTempo, type VoceStreaming } from './streaming'
import type { Capitolo } from './capitoli'
import { tempiFile, type IndiceFile } from './tempiFile'
import { logFailure } from './logFailure'

// Le sigle nel lettore: «Salta sigla», il salto da solo, il conto alla rovescia
// dai titoli di coda e i tempi imparati per la serie (vedi lib/sigle), o quelli
// esatti dell'episodio quando TheIntroDB li ha (lib/sigleOnline).
//
// Il <video> chiama `suTempo` a ogni timeupdate e `suSalto` a ogni seeked;
// `finito` lo segnano onEnded e onPlay.
export function useSigleLettore(
  videoRef: RefObject<HTMLVideoElement>,
  voce: VoceStreaming | null,
  conProssimo: boolean,
  vaiAlProssimo: () => void,
  capitoli: Capitolo[] = [],
) {
  // Dove si è nell'episodio: all'inizio (si può saltare la sigla), nella sigla
  // finale, finito. Si aggiornano solo quando cambiano, non a ogni timeupdate.
  // «Salta sigla» fisso, solo toccando, o niente (vedi `pulsanteSigla`).
  const [pulsante, setPulsante] = useState<'fisso' | 'con-comandi' | null>('con-comandi')
  const [inCoda, setInCoda] = useState(false)
  // L'ultimo minuto e quaranta resta una riserva quando manca il marcatore.
  const [fineVicina, setFineVicina] = useState(false)
  const [finito, setFinito] = useState(false)
  const [siglaSaltata, setSiglaSaltata] = useState(false)
  // Le caselle «salta sempre»: valgono per tutte le serie.
  const [scelte, setScelte] = useState<SaltaSigle>(leggiSaltaSigle)
  // Saltata da sola: da dove, per poterci tornare se il punto era sbagliato.
  const [rivedi, setRivedi] = useState<number | null>(null)
  useEffect(() => {
    if (rivedi === null) return
    const via = setTimeout(() => setRivedi(null), 8000)
    return () => clearTimeout(via)
  }, [rivedi])
  // Il conto alla rovescia partito dalla sigla finale, senza aspettare la fine.
  const [codaAutomatica, setCodaAutomatica] = useState(false)
  // L'ultimo «Salta sigla»: la barra trascinata subito dopo insegna dove
  // finisce (vedi `fineDaCorrezione`, in `suSalto`).
  const ultimoSalto = useRef<Salto | null>(null)

  const serie = voce?.media_type === 'tv' && voce.tmdb_id ? `tv-${voce.tmdb_id}` : null
  const [durataBase, setDurataBase] = useState<number | null>(null)
  useEffect(() => setDurataBase(serie ? leggiDurataSigla(serie) : null), [serie])
  const [punti, setPunti] = useState<PuntiSigla>(PUNTI_VUOTI)
  useEffect(() => setPunti(serie ? leggiPuntiSigla(serie) : PUNTI_VUOTI), [serie])
  // Quanto dura la sigla iniziale: dai tempi della serie, se ci sono, se no
  // quella di base. null fuori dalle serie: lì non si salta niente.
  const durataSigla = durataBase === null ? null : durataDaPunti(punti, durataBase)
  // Si salva subito, non dentro l'aggiornamento dello stato: passando
  // all'episodio dopo la pagina sparisce prima che quello venga eseguito.
  const imparaPunti = useCallback(
    (nuovi: Partial<PuntiSigla>) => {
      if (!serie) return
      const aggiornati = { ...punti, ...nuovi }
      salvaPuntiSigla(serie, aggiornati)
      setPunti(aggiornati)
    },
    [serie, punti],
  )
  // I tempi esatti di questo episodio, se TheIntroDB li ha: valgono più del
  // punto imparato per la serie, perché ogni episodio ha i suoi.
  const [online, setOnline] = useState<{ id: string; dati: SigleEpisodio | null }>()
  const voceTv = voce?.media_type === 'tv' ? voce : null
  const id = JSON.stringify([voceTv?.tmdb_id, voceTv?.stagione, voceTv?.episodio, voceTv?.drive_file_id])
  const esatte = online?.id === id ? online.dati : null
  const nome = voceTv?.nome_file
  const [indice, setIndice] = useState<{ nome: string; dati: IndiceFile | null }>()
  const attesaIndice = !!nome && !!window.__CIAK__ && indice?.nome !== nome
  useEffect(() => {
    if (!nome || !window.__CIAK__) return
    const controller = new AbortController()
    // Non avviare un salto imparato a zero mentre arriva il punto del file.
    const limite = setTimeout(() => {
      controller.abort()
      setIndice({ nome, dati: null })
    }, 2000)
    void fetch('/api/tempi-file', { method: 'POST', body: nome, signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw Error(String(res.status))
        const dati = await res.json()
        if (!controller.signal.aborted) setIndice({ nome, dati })
      }).catch(e => {
        if (!controller.signal.aborted) {
          setIndice({ nome, dati: null })
          logFailure('Tempi del file sul NAS')(e)
        }
      }).finally(() => clearTimeout(limite))
    return () => {
      clearTimeout(limite)
      controller.abort()
    }
  }, [nome])
  useEffect(() => {
    if (!voceTv?.tmdb_id || voceTv.stagione == null || voceTv.episodio == null) return
    let vivo = true
    void sigleEpisodio(voceTv.tmdb_id, voceTv.stagione, voceTv.episodio).then(dati => vivo && setOnline({ id, dati }))
    return () => {
      vivo = false
    }
  }, [id, voceTv?.tmdb_id, voceTv?.stagione, voceTv?.episodio])
  // Corretti dallo scarto della serie, se chi guarda li ha corretti.
  const siglaTheIntroDB = esatte?.inizio ? conScarto(esatte.inizio, punti.scarto) : null
  const [durataFile, setDurataFile] = useState<number | null>(null)
  const codaTheIntroDB = esatte?.finale?.da ?? null
  const locali = (d: number | null) => {
    const copia = indice && indice.nome === nome ? indice.dati : null
    const elenco = serie ? capitoli : []
    const base = tempiFile(d ?? 0, elenco, copia)
    if (base.inizio && copia?.fonti?.inizio === 'audio' && esatte) {
      base.inizio = tempiFile(d ?? 0, elenco, copia, esatte).inizio
    }
    return base
  }
  const file = locali(durataFile)
  // Una correzione di questa copia non deve cambiare lo scarto di TheIntroDB
  // per tutti gli altri episodi.
  const chiaveFine = 'ciak:fine-file:' + id
  const [rettifica, setRettifica] = useState<{ chiave: string; fine: number }>()
  useEffect(() => {
    try {
      setRettifica({ chiave: chiaveFine, fine: Number(localStorage.getItem(chiaveFine)) })
    } catch (e) { logFailure('Lettura fine sigla del file')(e) }
  }, [chiaveFine])
  // Un'altra edizione può avere marcatori a fine file o oltre. Ignorali:
  // il salto porterebbe alla fine e la coda non sarebbe mai raggiunta in tempo.
  const siglaPerDurata = (durata: number | null) => {
    const s = locali(durata).inizio
    const fine = rettifica?.chiave === chiaveFine ? rettifica.fine : 0
    if (s && durata && fine > s.da + 1 && fine < durata) return { ...s, a: fine }
    return s ?? (siglaTheIntroDB && (durata === null || siglaTheIntroDB.a < durata) ? siglaTheIntroDB : null)
  }
  const codaPerDurata = (durata: number | null) =>
    locali(durata).finale?.da ?? (codaTheIntroDB !== null && (durata === null || codaTheIntroDB < durata) ? codaTheIntroDB : null)
  const siglaEsatta = siglaPerDurata(durataFile)
  const codaEsatta = codaPerDurata(durataFile)

  // Premuto a mano durante la sigla finale: quanto mancava alla fine è dove
  // comincia la sigla finale di questa serie, per saltarla da sola. Un punto
  // già impostato (a mano o così) non si tocca: si cambia dalle «Sigle».
  const prossimoDallaSigla = useCallback(() => {
    const v = videoRef.current
    if (v && !finito && !codaAutomatica && punti.coda === null) {
      const coda = secondiAllaFine(v.currentTime, Number.isFinite(v.duration) ? v.duration : null)
      if (coda !== null) imparaPunti({ coda })
    }
    vaiAlProssimo()
  }, [videoRef, finito, codaAutomatica, punti.coda, imparaPunti, vaiAlProssimo])

  const siglaSaltabile = !attesaIndice && durataSigla !== null && pulsante !== null && !siglaSaltata && !finito

  // A mano insegna anche dove comincia la sigla in questa serie; da sola
  // (`automatica`) lascia per qualche secondo «↩ Rivedi la sigla». Il salto
  // si ricorda in `ultimoSalto`.
  function saltaSigla(automatica = false) {
    const v = videoRef.current
    if (!v || durataSigla === null) return
    const da = v.currentTime
    const durataVideo = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : null
    const sigla = siglaPerDurata(durataVideo)
    const a = arrivoSalto(da, punti, durataSigla, durataVideo, sigla)
    v.currentTime = a
    // Anche coi tempi esatti: se poi si riporta la barra dove la sigla finisce
    // davvero, quello è lo scarto di TheIntroDB per questa serie (suSalto).
    ultimoSalto.current = { da, a, quando: Date.now() }
    setSiglaSaltata(true)
    if (automatica) setRivedi(da)
    // Con i tempi esatti non c'è niente da imparare, e un inizio già noto non
    // lo sposta un salto premuto in ritardo: si parte da «Reimpara».
    else if (!sigla && punti.inizio === null) imparaPunti({ inizio: Math.round(da) })
  }

  function rivediSigla() {
    if (videoRef.current && rivedi !== null) videoRef.current.currentTime = rivedi
    setRivedi(null)
  }

  function cambiaScelte(nuove: Partial<SaltaSigle>) {
    const aggiornate = { ...scelte, ...nuove }
    salvaSaltaSigle(aggiornate)
    setScelte(aggiornate)
  }

  // Con i tempi esatti dell'episodio il pulsante è fisso durante la sigla e
  // la coda parte coi titoli; senza, il punto imparato per la serie e i primi
  // minuti.
  function suTempo(v: HTMLVideoElement) {
    const t = v.currentTime
    const durataVideo = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : null
    if (durataVideo !== durataFile) setDurataFile(durataVideo)
    const sigla = siglaPerDurata(durataVideo)
    const ora = sigla && !inSiglaEsatta(t, sigla) ? null :
      pulsanteSigla(t, { esatta: sigla, punti, durata: durataSigla ?? DURATA_SIGLA_PREDEFINITA })
    if (ora !== pulsante) setPulsante(ora)
    const inizioCoda = codaPerDurata(durataVideo)
    const coda = inizioCoda !== null ? t >= inizioCoda : inSiglaFinale(t, durataVideo)
    if (coda !== inCoda) setInCoda(coda)
    const vicina = inizioCoda !== null ? coda : cartelloProssimo(t, durataVideo, coda)
    if (vicina !== fineVicina) setFineVicina(vicina)
    const partenzaSigla = sigla?.da ?? punti.inizio
    if (!attesaIndice && scelte.inizio && !siglaSaltata && inizioSiglaRaggiunto(t, partenzaSigla)) saltaSigla(true)
    // Dalla sigla finale parte il conto alla rovescia; tornando indietro si
    // ferma, invece di cambiare episodio a metà scena.
    const nellaCoda =
      !attesaIndice && scelte.fine && conProssimo && (inizioCoda !== null ? coda : codaSiglaRaggiunta(t, durataVideo, punti.coda))
    if (nellaCoda !== codaAutomatica) setCodaAutomatica(nellaCoda)
  }

  function correggiFine(fine: number) {
    if (!file.inizio) return imparaPunti(correzioneFine(fine, esatte?.inizio ?? null))
    if (fine <= file.inizio.da + 1 || !durataFile || fine >= durataFile) return
    setRettifica({ chiave: chiaveFine, fine })
    try {
      localStorage.setItem(chiaveFine, String(fine))
    } catch (e) { logFailure('Salvataggio fine sigla del file')(e) }
  }

  function suSalto(t: number) {
    const fine = fineDaCorrezione(ultimoSalto.current, t, Date.now())
    if (fine !== null) {
      ultimoSalto.current = null
      correggiFine(fine)
    }
  }

  // «📍 La sigla finisce qui»: il punto in cui si è, detto apposta.
  function fineSiglaQui() {
    const v = videoRef.current
    if (!v || !serie) return
    correggiFine(v.currentTime)
  }

  // Per il pannello «Sigle»: i tempi esatti, quando valgono loro.
  const testoEsatte =
    siglaEsatta || codaEsatta !== null
      ? `Per questo episodio valgono ${file.inizio || file.finale ? 'i tempi del file integrati dove necessario' : 'i tempi esatti di TheIntroDB'}${
          siglaEsatta
            ? `: sigla da ${formattaTempo(siglaEsatta.da)} a ${formattaTempo(siglaEsatta.a)}${!file.inizio && punti.scarto ? ` (corretta per questa serie: TheIntroDB diceva ${formattaTempo(esatte?.inizio?.a ?? 0)})` : ''}`
            : ''
        }${codaEsatta !== null ? `${siglaEsatta ? ',' : ':'} titoli di coda da ${formattaTempo(codaEsatta)}` : ''}.`
      : null

  return {
    serie,
    durataSigla,
    punti,
    imparaPunti,
    scelte,
    cambiaScelte,
    pulsante,
    inCoda,
    // Il riquadro del prossimo episodio: con «passa subito» coi titoli di coda
    // (è da lì che si salta, e Ciak impara dove partono), se no solo verso la
    // fine, per non coprire immagine e sottotitoli (vedi cartelloProssimo).
    cartelloProssimo: scelte.fine ? inCoda : fineVicina,
    finito,
    setFinito,
    codaAutomatica,
    rivedi,
    rivediSigla,
    siglaSaltabile,
    saltaSigla,
    prossimoDallaSigla,
    suTempo,
    suSalto,
    fineSiglaQui,
    conEsatteInizio: siglaEsatta !== null,
    conEsatteFine: codaEsatta !== null,
    testoEsatte,
  }
}
