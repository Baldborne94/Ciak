import { datiHls } from './prestazioniVideo'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { logFailure } from './logFailure'
import { esitoErroreHls } from './erroriHls'
import { descriviTraccia, ordinaPerQualita, qualitaVtt, type TracciaDaOrdinare } from './qualitaSottotitoli'
import { infoVideoJellyfin, sottotitoliDaChiedere, sottotitoloJellyfin, type InfoJellyfin } from './jellyfin'
import { nomeLingua } from './sottotitoli'
import type { StatoSottotitoli, Traccia } from './useSottotitoli'
import type { InfoFile } from './fileVideo'

// I pezzi del lettore per i video del server di casa (Jellyfin). Il lettore è
// lo stesso dei video della cartella; cambia da dove arrivano il file, i
// sottotitoli e le altre lingue.

export function useInfoCasa(fileId: string, attivo: boolean): { info: InfoJellyfin | null; errore: string | null } {
  const [info, setInfo] = useState<InfoJellyfin | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  useEffect(() => {
    setInfo(null)
    setErrore(null)
    if (!attivo) return
    let vivo = true
    infoVideoJellyfin(fileId)
      .then((i) => vivo && setInfo(i))
      .catch((e: unknown) => {
        if (!vivo) return
        setErrore(e instanceof Error ? e.message : 'Il server di casa non risponde.')
        logFailure('Video del server di casa')(e)
      })
    return () => {
      vivo = false
    }
  }, [fileId, attivo])
  return { info, errore }
}

// I codici di Jellyfin («ita», «eng») come quelli dei sottotitoli di Ciak.
function linguaCiak(lingua: string | null): 'it' | 'en' | null {
  if (lingua === 'ita' || lingua === 'it') return 'it'
  if (lingua === 'eng' || lingua === 'en') return 'en'
  return null
}

const AVVISO_LENTO_MS = 8000

type Arrivata = TracciaDaOrdinare & { traccia: Traccia }

// I sottotitoli che Jellyfin conosce (i .srt accanto al file e quelli di
// testo dentro il file), già in WebVTT. Con la stessa forma di
// `useSottotitoli`, così il lettore li tratta allo stesso modo.
export function useSottotitoliCasa(fileId: string, info: InfoJellyfin | null) {
  const [arrivate, setArrivate] = useState<Arrivata[]>([])
  const [stato, setStato] = useState<StatoSottotitoli>('cerco')
  const [messaggio, setMessaggio] = useState<string | null>(null)
  const url = useRef<string[]>([])

  useEffect(() => {
    if (!info) return
    let vivo = true
    setStato('cerco')
    // Uno per lingua, e ognuno si mostra appena arriva: aspettarli tutti
    // insieme voleva dire aspettare il più lento.
    const scelti = sottotitoliDaChiedere(info.sottotitoli)
    if (scelti.length === 0) {
      setArrivate([])
      setMessaggio('Nessun sottotitolo sul server di casa: li cerco su OpenSubtitles.')
      setStato('nessuno')
      return
    }
    setArrivate([])
    setMessaggio(null)
    // Uno dentro il file la prima volta può metterci minuti: lo si dice.
    const lento = setTimeout(() => {
      if (vivo) setMessaggio('Jellyfin sta estraendo i sottotitoli dal file: la prima volta ci mette un po’, poi sono pronti subito.')
    }, AVVISO_LENTO_MS)
    let arrivati = 0
    let falliti = 0
    let ultimo: unknown = null
    const fatto = () => {
      if (!vivo || arrivati + falliti < scelti.length) return
      clearTimeout(lento)
      if (falliti > 0) logFailure('Sottotitoli del server di casa')(new Error(`${falliti} sottotitoli su ${scelti.length} non letti: ${String(ultimo)}`))
      setMessaggio(arrivati === 0 ? 'I sottotitoli del server di casa non si leggono: li cerco su OpenSubtitles.' : null)
      setStato(arrivati > 0 ? 'pronti' : 'errore')
    }
    scelti.forEach((s, i) => {
      fetch(sottotitoloJellyfin(fileId, info, s.indice))
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const vtt = (await res.text()).replace(/^\uFEFF/, '')
          if (!vivo) return
          const lingua = linguaCiak(s.lingua)
          const blob = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }))
          url.current.push(blob)
          const traccia: Traccia = {
            chiave: `casa-${s.indice}`,
            url: blob,
            lingua,
            etichetta: `${lingua ? nomeLingua(lingua) : s.titolo || `Sottotitoli ${i + 1}`} · ${s.esterno ? 'dalla cartella' : 'dal file'}`,
            vtt,
          }
          arrivati++
          setArrivate((attuali) => [...attuali, { lingua: s.lingua, titolo: s.titolo, forzato: s.forzato, ...qualitaVtt(vtt), traccia }])
          // Il primo che arriva basta per sceglierlo dal CC.
          setStato('pronti')
        })
        .catch((e: unknown) => {
          falliti++
          ultimo = e
        })
        .finally(fatto)
    })
    return () => {
      vivo = false
      clearTimeout(lento)
    }
  }, [fileId, info])

  useEffect(
    () => () => {
      for (const u of url.current) URL.revokeObjectURL(u)
    },
    [],
  )

  // In ordine di qualità a ogni arrivo: il lettore mostra la prima della
  // lingua scelta, e finché non la si tocca passa da sé alla migliore appena
  // arriva (vedi qualitaSottotitoli.ts). Nel menu, cos'è quella che non è intera.
  const tracce = useMemo(
    () =>
      ordinaPerQualita(arrivate).map((x, _, tutte) => {
        const cosa = descriviTraccia(x, tutte)
        return cosa ? { ...x.traccia, etichetta: `${x.traccia.etichetta} · ${cosa}`, tipo: cosa } : x.traccia
      }),
    [arrivate],
  )

  // Quello che il lettore usa di `useSottotitoli`: il nome del file e le
  // cartelle servono al titolo quando il video non è ancora riconosciuto.
  const infoFile = useMemo<InfoFile | null>(
    () => (info ? { id: fileId, name: info.nome, size: info.dimensione, mimeType: '', parents: [] } : null),
    [fileId, info],
  )
  return {
    info: infoFile,
    cartella: info?.cartella ?? null,
    serie: info?.serie ?? null,
    tracce,
    stato,
    messaggio,
    altri: {} as Record<string, boolean>,
    // «Prova un altro» è dei sottotitoli cercati online: qui non ce ne sono.
    provaAltro: (chiave: string) => void chiave,
  }
}

// Il video convertito da Jellyfin (HLS) nel <video>: con hls.js dove il
// browser non lo legge da sé (Firefox, Chrome sul computer), nativo dove sì.
// hls.js si carica solo qui, quando serve: pesa, e quasi tutti i film partono
// diretti. La versione «light» (un terzo in meno): Jellyfin manda una lingua
// per flusso e niente sottotitoli dentro, che è ciò che la light non fa.
export function useHls(videoRef: RefObject<HTMLVideoElement>, url: string | null, ripresa: RefObject<number> | undefined, suErrore: (messaggio: string) => void) {
  const errore = useRef(suErrore)
  errore.current = suErrore
  useEffect(() => {
    const video = videoRef.current
    if (!url || !video) return
    let chiuso = false
    // Chiedere prima il segmento iniziale e poi quello della ripresa
    // costringerebbe il NAS ad avviare due volte la conversione.
    const da = ripresa?.current ?? 0
    let distruggi: (() => void) | null = null
    void import('hls.js/light')
      .then(({ default: Hls }) => {
        if (chiuso) return
        if (!Hls.isSupported()) {
          if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = url
          else errore.current('Questo browser non sa riprodurre i video convertiti dal server di casa.')
          return
        }
        // Una scorta lunga: quando il NAS converte più in fretta del film (o
        // copia soltanto) si porta avanti di due minuti, e un momento lento
        // della rete o della CPU non ferma il film. Il tetto di hls.js in byte
        // (60 MB) a 20 Mbps erano 24 secondi; 150 MB è circa quanto Chrome
        // concede a un video. Dietro se ne tiene un minuto, per i salti indietro.
        const hls = new Hls({ startPosition: da > 0 ? da : -1, maxBufferLength: 120, maxMaxBufferLength: 300, maxBufferSize: 150 * 1000 * 1000, backBufferLength: 60 })
        // Cosa fare a ogni errore lo decide esitoErroreHls (logica pura).
        let riprese = 0
        hls.on(Hls.Events.ERROR, (_e, dati) => {
          const esito = esitoErroreHls(dati, riprese)
          if (esito.azione === 'ignora') return
          if (esito.azione === 'riprova') {
            riprese++
            hls.startLoad()
          } else if (esito.azione === 'recupera') {
            riprese++
            hls.recoverMediaError()
          } else {
            hls.destroy()
            // Nel diario anche il codice e l'indirizzo (senza token): è ciò
            // che serve per capire un rifiuto di Jellyfin a posteriori.
            logFailure('Video convertito dal server di casa')(
              new Error(`${dati.details} HTTP ${dati.response?.code ?? '-'} ${url.replace(/api_key=[^&]+/, 'api_key=…')}`),
            )
            errore.current(esito.messaggio)
          }
        })
        hls.on(Hls.Events.FRAG_LOADED, (_e, { frag, payload }) => {
          riprese = 0
          // Il peso del segmento diviso per la sua durata misura il flusso,
          // non la velocità di download. Escludiamo le intestazioni iniziali.
          if (frag.type === 'main' && frag.duration > 0 && frag.sn !== 'initSegment') {
            const livello = hls.levels[frag.level]
            datiHls.set(video, {
              codec: livello?.videoCodec?.split('.')[0],
              bitrate: (payload.byteLength * 8) / frag.duration,
            })
          }
        })
        hls.loadSource(url)
        hls.attachMedia(video)
        distruggi = () => hls.destroy()
      })
      .catch((e: unknown) => {
        logFailure('Caricamento di hls.js')(e)
        errore.current('Il lettore per i video convertiti non si è caricato: ricarica la pagina.')
      })
    return () => {
      chiuso = true
      datiHls.delete(video)
      distruggi?.()
    }
  }, [videoRef, url, ripresa])
}
