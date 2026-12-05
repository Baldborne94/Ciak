import { useEffect, useMemo, useState } from 'react'
import { useElencoVideoteca } from './useElencoVideoteca'
import { listAll } from './userTitles'
import { elencaFilmOffline, SpazioFinito, spazio } from './filmOffline'
import { eJellyfin, infoVideoJellyfin } from './jellyfin'
import { copiaDaCasa, sottotitoliPerCopia } from './copiaDaCasa'
import { fileDallaCartella } from './cartellaLocale'
import { copiaFilmInCiak } from './copiaInCiak'
import { logFailure } from './logFailure'
import { usePersistedState } from './usePersistedState'
import { candidatiValigia, spazioUtile, totaleValigia, videoDellaValigia, type VideoValigia } from './valigia'
import type { User } from '@supabase/supabase-js'

// La valigia (vedi valigia.ts) nella pagina: ciò che si sceglie (ricordato
// sul dispositivo, così si può preparare in più volte), i suggerimenti, quanto
// spazio c'è, e il salvataggio in fila di ciò che si è scelto. Uno alla volta: due film da gigabyte insieme si contendono la rete
// (e il PC di casa, che li converte) senza finire prima.

export type StatoVoce = 'attesa' | 'salvo' | 'fatto' | 'errore'

// Salva un video in Ciak come farebbe «Salva in Ciak» nel lettore.
async function salvaInCiak(v: VideoValigia): Promise<void> {
  if (eJellyfin(v.id)) {
    const info = await infoVideoJellyfin(v.id)
    await copiaDaCasa({ fileId: v.id, titolo: v.titolo, info, audio: null, sottotitoli: await sottotitoliPerCopia(v.id, info) })
    return
  }
  const film = await fileDallaCartella(v.id)
  if (!film) throw new Error(`«${v.titolo}» non è più nella cartella.`)
  await copiaFilmInCiak(film, v.titolo, film.serie)
}

export function useValigia(user: User | null) {
  const elenco = useElencoVideoteca(user)
  const [giorni, setGiorni] = usePersistedState('ciak:valigia-giorni', 3)
  const [orePerGiorno, setOrePerGiorno] = usePersistedState('ciak:valigia-ore', 2)
  const [liberi, setLiberi] = useState<number | null>(null)
  const [salvati, setSalvati] = useState<Set<string> | null>(null)
  const [daVedere, setDaVedere] = useState<Set<string>>(new Set())
  const [sceltiId, setSceltiId] = usePersistedState<string[]>('ciak:valigia-scelti', [])
  const [stati, setStati] = useState<Record<string, StatoVoce>>({})
  const [messaggio, setMessaggio] = useState<string | null>(null)
  // Quelli salvati in questa visita: dalla valigia escono (sono già in Ciak),
  // ma si mostrano a parte, per vedere cosa è andato a buon fine.
  const [salvatiOra, setSalvatiOra] = useState<VideoValigia[]>([])

  const aggiornaSpazio = () => {
    void spazio().then((s) => setLiberi(s?.disponibile ?? null))
    elencaFilmOffline().then(
      (f) => setSalvati(new Set(f.filter((x) => x.stato === 'completo').map((x) => x.id))),
      (e: unknown) => {
        logFailure('Valigia: film salvati')(e)
        setSalvati(new Set())
      },
    )
  }
  useEffect(aggiornaSpazio, [])
  useEffect(() => {
    if (!user) return
    listAll(user.id).then(
      (t) => setDaVedere(new Set(t.filter((x) => x.status === 'to_watch' && x.media_type === 'movie').map((x) => `movie-${x.tmdb_id}`))),
      logFailure('Valigia: lista «da vedere»'),
    )
  }, [user])

  // Tutto ciò che si può mettere in valigia; ciò che è già salvato no.
  const tutti = useMemo(
    () => (salvati ? videoDellaValigia({ video: elenco.video, archivio: elenco.archivio, salvati }) : []),
    [elenco.video, elenco.archivio, salvati],
  )
  // Le scelte, nell'ordine in cui si sono fatte; un video salvato o non più
  // nella videoteca esce da sé.
  const scelti = useMemo(() => {
    const perId = new Map(tutti.map((v) => [v.id, v]))
    return sceltiId.flatMap((id) => perId.get(id) ?? [])
  }, [tutti, sceltiId])
  const totale = useMemo(() => totaleValigia(scelti), [scelti])
  // I suggerimenti: proposte, che entrano solo se le si aggiunge.
  const suggerimenti = useMemo(() => {
    if (!salvati) return []
    const dentro = new Set(sceltiId)
    return candidatiValigia({ video: elenco.video, archivio: elenco.archivio, vistiNelDiario: elenco.vistiNelDiario, daVedere, salvati }).filter((c) => !dentro.has(c.id))
  }, [elenco.video, elenco.archivio, elenco.vistiNelDiario, daVedere, salvati, sceltiId])

  const inCorso = Object.values(stati).includes('salvo')
  async function salvaTutto() {
    setMessaggio(null)
    const lista = scelti.filter((v) => stati[v.id] !== 'fatto')
    setStati((s) => ({ ...s, ...Object.fromEntries(lista.map((v) => [v.id, 'attesa' as const])) }))
    let falliti = 0
    let ultimo: unknown = null
    for (const v of lista) {
      setStati((s) => ({ ...s, [v.id]: 'salvo' }))
      try {
        await salvaInCiak(v)
        setStati((s) => ({ ...s, [v.id]: 'fatto' }))
        setSalvatiOra((g) => [...g, v])
      } catch (e) {
        setStati((s) => ({ ...s, [v.id]: 'errore' }))
        if (e instanceof SpazioFinito) {
          setMessaggio('Lo spazio sul dispositivo è finito: gli altri restano a casa.')
          break
        }
        falliti++
        ultimo = e
      }
    }
    if (falliti > 0) {
      logFailure('Valigia')(new Error(`${falliti} video su ${lista.length}: ${String(ultimo)}`))
      setMessaggio((m) => m ?? `${falliti === 1 ? 'Un video non si è salvato' : `${falliti} video non si sono salvati`}: riprova, o aprili dal lettore.`)
    }
    aggiornaSpazio()
  }

  return {
    elenco,
    giorni,
    setGiorni,
    orePerGiorno,
    setOrePerGiorno,
    liberi,
    tutti,
    scelti,
    totale,
    suggerimenti,
    // Il tempo che si avrà e lo spazio che si può usare: per dire se ci sta,
    // non per scegliere al posto di chi parte.
    minutiDisponibili: giorni * orePerGiorno * 60,
    byteUtili: liberi === null ? null : spazioUtile(liberi),
    aggiungi: (...ids: string[]) => setSceltiId((s) => [...s, ...ids.filter((id) => !s.includes(id))]),
    togli: (id: string) => setSceltiId((s) => s.filter((x) => x !== id)),
    svuota: () => setSceltiId([]),
    stati,
    salvatiOra,
    inCorso,
    salvaTutto,
    messaggio,
    pronto: elenco.caricato && salvati !== null,
  }
}
