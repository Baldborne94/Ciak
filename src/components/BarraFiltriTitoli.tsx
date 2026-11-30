import { FilterBar, FilterGroup, ChipGroup, RatingSlider, filterSelectClass } from './FilterBar'
import { LANGUAGES, YEARS } from '../lib/filters'
import type { FiltriTitoli, Kind, TitleSort } from '../lib/filtriRicerca'

const KIND_FILTERS: { value: Kind; label: string }[] = [
  { value: 'all', label: 'Tutti' },
  { value: 'movie', label: 'Film' },
  { value: 'tv', label: 'Serie TV' },
  { value: 'anime', label: '⛩️ Anime' },
  { value: 'cartoons', label: '🎨 Cartoni' },
]

// I filtri della scheda Titoli di Cerca. Il Tipo c'è sempre (porta anche ad
// anime e cartoni); gli affinamenti solo quando c'è qualcosa da filtrare — una
// ricerca, o le liste di anime e cartoni — così la vista «Di tendenza» a campo
// vuoto resta pulita.
export default function BarraFiltriTitoli({
  filtri,
  sortBy,
  affinamenti,
  onFiltri,
  onSort,
}: {
  filtri: FiltriTitoli
  sortBy: TitleSort
  affinamenti: boolean
  onFiltri: (cambio: Partial<FiltriTitoli>) => void
  onSort: (s: TitleSort) => void
}) {
  const { kind, minRating, year, lang } = filtri
  return (
    <FilterBar>
      <FilterGroup label="Tipo">
        <ChipGroup options={KIND_FILTERS} value={kind} onChange={(k) => onFiltri({ kind: k })} />
      </FilterGroup>
      {affinamenti && (
        <>
          <RatingSlider value={minRating} onChange={(v) => onFiltri({ minRating: v })} />
          <select aria-label="Filtra per anno"
            value={year}
            onChange={(e) => onFiltri({ year: e.target.value })}
            className={filterSelectClass}
          >
            <option value="">Anno: qualsiasi</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select aria-label="Filtra per lingua"
            value={lang}
            onChange={(e) => onFiltri({ lang: e.target.value })}
            className={filterSelectClass}
          >
            <option value="">Lingua: qualsiasi</option>
            {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <select aria-label="Ordina i risultati"
            value={sortBy}
            onChange={(e) => onSort(e.target.value as TitleSort)}
            className={filterSelectClass}
          >
            <option value="relevance">Ordina: popolarità</option>
            <option value="date_desc">Più recenti</option>
            <option value="date_asc">Meno recenti</option>
            <option value="rating_desc">Voto più alto</option>
          </select>
          {(minRating > 0 || year || lang || sortBy !== 'relevance') && (
            <button
              onClick={() => { onFiltri({ minRating: 0, year: '', lang: '' }); onSort('relevance') }}
              className="text-sm text-projector/80 hover:text-projector"
            >
              ✕ Azzera
            </button>
          )}
        </>
      )}
    </FilterBar>
  )
}
