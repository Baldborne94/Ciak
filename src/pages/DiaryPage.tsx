import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import SavedTitleCard from '../components/SavedTitleCard'
import DiaryFiltersBar from '../components/DiaryFiltersBar'
import DiaryRow from '../components/DiaryRow'
import { EmptyState, ErrorState } from '../components/States'
import { ScheletroRighe } from '../components/Scheletri'
import { useDiario } from '../lib/useDiario'
import { FILTRI_VUOTI, generiPresenti, type FiltriDiario } from '../lib/diaryFilters'
import {
  componiDiario,
  formatDate,
  giorniFiltrati,
  itemKey,
  itemRating,
  itemTmdbKey,
  senzaDataFiltrati,
} from '../lib/diaryTimeline'

export default function DiaryPage() {
  const { entries, titles, loading, error, nomiGeneri, remove, changeRating, rateWatched } = useDiario()
  // Filtri: ricerca testuale (titolo/recensione), anno di visione, voto minimo,
  // tipo, genere e «solo con recensione».
  const [filtri, setFiltri] = useState<FiltriDiario>(FILTRI_VUOTI)

  const diario = useMemo(() => componiDiario(entries, titles), [entries, titles])
  const { groups, dates } = useMemo(() => giorniFiltrati(diario, filtri), [diario, filtri])

  // I generi da offrire: solo quelli presenti nel diario, col più frequente in
  // cima. Contati sull'intera timeline, non su ciò che è già filtrato — se no
  // scegliere un genere farebbe sparire tutti gli altri dal menu.
  const generi = useMemo(
    () => generiPresenti([...diario.voci.values()], nomiGeneri),
    [diario, nomiGeneri],
  )

  const watchedOnly = senzaDataFiltrati(diario.watchedUndated, filtri)

  const isEmpty = entries.length === 0 && diario.watched.length === 0
  const noMatches = !isEmpty && dates.length === 0 && watchedOnly.length === 0

  return (
    <div>
      <PageHeader
        eyebrow="Il tuo registro"
        title="Visti & Diario"
        subtitle="Tutto ciò che hai guardato: le visioni datate in ordine di data e i titoli segnati come visti. Tocca le stelle per cambiare il voto."
      >
        <Link to="/anno" className="btn-ghost">
          📅 Il tuo anno
        </Link>
      </PageHeader>

      {!loading && !error && !isEmpty && (
        <DiaryFiltersBar filtri={filtri} onChange={setFiltri} years={diario.years} generi={generi} />
      )}

      {loading ? (
        <ScheletroRighe etichetta="Sfoglio il diario…" intestazione quante={4} />
      ) : error ? (
        <ErrorState title="Diario non disponibile" message={error} />
      ) : isEmpty ? (
        <EmptyState
          title="Ancora niente da mostrare"
          message="Apri la scheda di un titolo: segnalo come «Visto» o usa «Segna nel diario» per registrare quando l'hai guardato."
          icon="📖"
        />
      ) : noMatches ? (
        <EmptyState
          title="Nessun risultato"
          message="Nessuna voce del diario corrisponde ai filtri. Prova ad allargare la ricerca."
          icon="🔍"
        />
      ) : (
        <div className="space-y-10">
          {dates.map((date) => (
            <div key={date}>
              <h2 className="mb-4 font-display text-xl capitalize tracking-wide text-projector">
                {formatDate(date)}
              </h2>
              <div className="space-y-3">
                {groups[date].map((it) =>
                  it.kind === 'watched' ? (
                    <DiaryRow
                      key={itemKey(it)}
                      item={it}
                      voto={it.record.personal_rating}
                      onVoto={(v) => rateWatched(it.record, v)}
                    />
                  ) : (
                    <DiaryRow
                      key={itemKey(it)}
                      item={it}
                      voto={itemRating(it, diario.ratingByTitle)}
                      visto={diario.watchedKeys.has(itemTmdbKey(it))}
                      visioni={diario.viewingsByTitle[itemTmdbKey(it)] ?? 0}
                      onVoto={(v) => changeRating(it.entry, v)}
                      onRimuovi={() => remove(it.entry)}
                    />
                  ),
                )}
              </div>
            </div>
          ))}

          {watchedOnly.length > 0 && (
            <div>
              <h2 className="mb-1 font-display text-xl tracking-wide text-projector">
                Visti (senza data)
              </h2>
              <p className="mb-4 text-sm text-zinc-500">
                Titoli che hai segnato come visti senza registrarli nel diario. Aprili e usa «Segna
                nel diario» per dargli una data e un voto.
              </p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
                {watchedOnly.map((record) => (
                  <SavedTitleCard key={record.id} record={record} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
