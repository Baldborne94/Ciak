import { useEffect, useState } from 'react'
import { useAuth } from './auth'
import { addDiaryEntry, deleteDiaryEntry, listDiary, updateDiaryEntry } from './diary'
import { backfillReadableTitles, backfillTitlesFromDiary, listAll, upsertUserTitle } from './userTitles'
import { useToast } from './toastCtx'
import { logFailure } from './logFailure'
import { useLibrary } from './libraryCtx'
import { getGenres } from './tmdb'
import { localDay, todayISO } from './diaryTimeline'
import type { DiaryEntry, UserTitle } from './types'

// I dati della pagina Visti & Diario e le azioni che li cambiano: il caricamento
// (con le due riparazioni una tantum dello storico), il voto e la rimozione di
// una visione, il voto di un titolo "Visto" senza voce di diario, e i nomi dei
// generi per il filtro.
export function useDiario() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const { refresh } = useLibrary()
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  // Tutte le righe di user_titles, non solo i "Visto": servono anche i voti dei
  // titoli con altro stato, così una visione senza stelle può mostrare il voto
  // che l'utente ha dato nella scheda.
  const [titles, setTitles] = useState<UserTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // id → nome dei generi, da TMDB. Se non arrivano, il menu dei generi non
  // compare: meglio nasconderlo che offrire scelte senza etichetta.
  const [nomiGeneri, setNomiGeneri] = useState<Map<number, string>>(new Map())

  useEffect(() => {
    if (!user) return
    setLoading(true)
    // Carichiamo sia il diario (visioni datate) sia la collezione: così questa è
    // l'unica pagina di tutto ciò che hai guardato, e i due lati si allineano.
    Promise.all([listDiary(user.id), listAll(user.id)])
      .then(async ([diary, all]) => {
        setEntries(diary)
        setTitles(all)

        // Riparazione una tantum dello storico: per un periodo una visione
        // senza voto non creava la scheda del titolo, quindi quei film
        // risultavano visti qui ma non avevano il badge sulle card né
        // entravano nelle statistiche. Il flag evita di riscansionare a ogni
        // apertura, come per la riparazione dei generi nel Profilo di gusto.
        const flag = `ciak:diary-titles-backfill:${user.id}`
        if (!localStorage.getItem(flag)) {
          const create = await backfillTitlesFromDiary(user.id, diary, all).catch((e: Error) => {
            logFailure('schede mancanti non ricostruite dal diario')(e)
            return 0
          })
          localStorage.setItem(flag, '1')
          if (create > 0) {
            // Ricarichiamo la collezione e l'indice dei badge, così le schede
            // appena ricostruite si vedono senza dover ricaricare la pagina.
            await listAll(user.id).then(setTitles).catch(logFailure('collezione non ricaricata'))
            refresh()
            showToast(
              create === 1
                ? 'Ho ritrovato 1 titolo visto che mancava dalla collezione.'
                : `Ho ritrovato ${create} titoli visti che mancavano dalla collezione.`,
              'success',
            )
          }
        }

        // Seconda riparazione una tantum: i titoli stranieri salvati prima del
        // ripiego sull'inglese sono ancora nello script originale (es. «오징어
        // 게임»). Li rileggiamo da TMDB e li riscriviamo leggibili, qui e in
        // collezione. Flag a parte: chi aveva già fatto la prima riparazione
        // deve poter fare anche questa.
        const flagTitoli = `ciak:diary-readable-titles-backfill:${user.id}`
        if (!localStorage.getItem(flagTitoli)) {
          const fixed = await backfillReadableTitles(user.id, diary, all).catch((e: Error) => {
            logFailure('titoli storici non resi leggibili')(e)
            return 0
          })
          localStorage.setItem(flagTitoli, '1')
          if (fixed > 0) {
            await Promise.all([
              listDiary(user.id).then(setEntries).catch(logFailure('diario non ricaricato')),
              listAll(user.id).then(setTitles).catch(logFailure('collezione non ricaricata')),
            ])
            refresh()
            showToast(
              fixed === 1
                ? 'Ho reso leggibile 1 titolo straniero nello storico.'
                : `Ho reso leggibili ${fixed} titoli stranieri nello storico.`,
              'success',
            )
          }
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
    // refresh e showToast sono stabili (useCallback nei rispettivi provider):
    // dichiararli non fa ripartire il caricamento a ogni render.
  }, [user, refresh, showToast])

  // I nomi dei generi arrivano da TMDB (film e serie insieme: un id vale per
  // entrambi i cataloghi). Best effort — senza, il filtro per genere non si
  // mostra e il resto della pagina funziona lo stesso.
  useEffect(() => {
    let annullato = false
    Promise.all([getGenres('movie'), getGenres('tv')])
      .then(([film, serie]) => {
        if (annullato) return
        const m = new Map<number, string>()
        for (const g of [...film, ...serie]) m.set(g.id, g.name)
        setNomiGeneri(m)
      })
      .catch(logFailure('generi del diario non caricati'))
    return () => {
      annullato = true
    }
  }, [])

  async function remove(entry: DiaryEntry) {
    if (!user) return
    try {
      await deleteDiaryEntry(user.id, entry)
      setEntries((prev) => prev.filter((e) => e.id !== entry.id))
    } catch (e) {
      showToast(`Impossibile rimuovere dal diario: ${(e as Error).message}`)
    }
  }

  async function changeRating(entry: DiaryEntry, rating: number | null) {
    if (!user) return
    // Aggiornamento ottimistico: la UI risponde subito, poi confermiamo.
    setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, rating } : e)))
    try {
      await updateDiaryEntry(user.id, entry, { rating })
    } catch (e) {
      // Ripristina il valore precedente e avvisa.
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? entry : e)))
      showToast(`Voto non salvato: ${(e as Error).message}`)
    }
  }

  // Aggiornamento ottimistico del voto di un titolo in collezione.
  function patchTitleRating(id: string, personal_rating: number | null) {
    setTitles((ts) => ts.map((t) => (t.id === id ? { ...t, personal_rating } : t)))
  }

  // Voto di un titolo segnato "Visto" che non ha ancora una voce nel diario.
  // Dare un voto = registrare la visione: creiamo la voce di diario (datata dal
  // giorno in cui l'hai segnato visto) così il voto compare subito nella lista e
  // la riga diventa una normale voce del diario (modificabile ed eliminabile).
  async function rateWatched(record: UserTitle, rating: number | null) {
    if (!user) return

    // Voto azzerato su un titolo senza voce di diario: aggiorniamo solo il voto
    // in user_titles, la riga resta "Visto" senza data di visione registrata.
    if (rating == null) {
      const prev = record.personal_rating
      patchTitleRating(record.id, null)
      try {
        await upsertUserTitle(
          user.id,
          {
            tmdbId: record.tmdb_id,
            mediaType: record.media_type === 'movie' ? 'movie' : 'tv',
            title: record.title,
            posterPath: record.poster_path,
            genreIds: record.genre_ids ?? [],
          },
          { personal_rating: null },
        )
      } catch (e) {
        patchTitleRating(record.id, prev)
        showToast(`Voto non salvato: ${(e as Error).message}`)
      }
      return
    }

    // Feedback immediato sulle stelle mentre registriamo la visione.
    patchTitleRating(record.id, rating)
    try {
      const entry = await addDiaryEntry(
        user.id,
        {
          tmdbId: record.tmdb_id,
          mediaType: record.media_type,
          title: record.title,
          posterPath: record.poster_path,
        },
        {
          watchedOn: record.watched_at ? localDay(record.watched_at) : todayISO(),
          rating,
          note: null,
        },
      )
      // Ora è una voce del diario: aggiungendola alle voci datate la riga smette
      // di essere un "Visto senza data" (esce dai visti fuori diario da sola).
      setEntries((prev) => [entry, ...prev])
    } catch (e) {
      patchTitleRating(record.id, record.personal_rating)
      showToast(`Voto non salvato: ${(e as Error).message}`)
    }
  }

  return { entries, titles, loading, error, nomiGeneri, remove, changeRating, rateWatched }
}
