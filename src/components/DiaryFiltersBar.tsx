import { useState } from 'react'
import {
  FILTRI_VUOTI,
  TIPI,
  contaFiltriAttivi,
  filtriAttivi,
  type FiltriDiario,
  type FiltroTipo,
  type GenerePresente,
} from '../lib/diaryFilters'

// La barra dei filtri del diario: la ricerca sempre in vista, gli altri
// controlli dietro il pulsante «Filtri» sul telefono. Le regole stanno in
// diaryFilters.ts; qui solo i controlli che le impostano.
export default function DiaryFiltersBar({
  filtri,
  onChange,
  years,
  generi,
}: {
  filtri: FiltriDiario
  onChange: (f: FiltriDiario) => void
  years: string[]
  generi: GenerePresente[]
}) {
  // Su telefono i filtri stanno chiusi: aperti sono sei controlli impilati, cioè
  // uno schermo intero prima di vedere anche solo un film. La ricerca invece
  // resta sempre fuori, perché è quella che si usa.
  const [filtriAperti, setFiltriAperti] = useState(false)
  const cambia = (patch: Partial<FiltriDiario>) => onChange({ ...filtri, ...patch })
  const quanti = contaFiltriAttivi(filtri)

  return (
    <div className="mb-8">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[12rem]">
          <label htmlFor="diary-search" className="text-xs uppercase tracking-wider text-zinc-500">
            Cerca
          </label>
          <input
            id="diary-search"
            type="search"
            value={filtri.query}
            onChange={(e) => cambia({ query: e.target.value })}
            placeholder="Titolo o testo della recensione…"
            className="input-cine mt-1 w-full py-2 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => setFiltriAperti((a) => !a)}
          aria-expanded={filtriAperti}
          aria-controls="diary-filtri"
          className="btn-ghost py-2 text-sm sm:hidden"
        >
          Filtri{quanti > 0 ? ` (${quanti})` : ''}
        </button>
      </div>

      <div
        id="diary-filtri"
        className={`mt-3 flex-wrap items-end gap-3 sm:flex ${filtriAperti ? 'flex' : 'hidden'}`}
      >
        <div>
          <label htmlFor="diary-year" className="text-xs uppercase tracking-wider text-zinc-500">
            Anno
          </label>
          <select
            id="diary-year"
            value={filtri.anno}
            onChange={(e) => cambia({ anno: e.target.value })}
            className="input-cine mt-1 py-2 text-sm"
          >
            <option value="all">Tutti</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="diary-rating" className="text-xs uppercase tracking-wider text-zinc-500">
            Voto minimo
          </label>
          <select
            id="diary-rating"
            value={filtri.votoMin}
            onChange={(e) => cambia({ votoMin: Number(e.target.value) })}
            className="input-cine mt-1 py-2 text-sm"
          >
            <option value={0}>Qualsiasi</option>
            {[1, 2, 3, 4, 4.5, 5].map((r) => (
              <option key={r} value={r}>{r}★ e oltre</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="diary-tipo" className="text-xs uppercase tracking-wider text-zinc-500">
            Tipo
          </label>
          <select
            id="diary-tipo"
            value={filtri.tipo}
            onChange={(e) => cambia({ tipo: e.target.value as FiltroTipo })}
            className="input-cine mt-1 py-2 text-sm"
          >
            {TIPI.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        {/* Il menu dei generi compare solo se ce ne sono: su un diario appena
            iniziato una tendina con una voce sola è solo ingombro. */}
        {generi.length > 0 && (
          <div>
            <label htmlFor="diary-genere" className="text-xs uppercase tracking-wider text-zinc-500">
              Genere
            </label>
            <select
              id="diary-genere"
              value={filtri.genere}
              onChange={(e) => cambia({ genere: e.target.value === 'all' ? 'all' : Number(e.target.value) })}
              className="input-cine mt-1 py-2 text-sm"
            >
              <option value="all">Tutti</option>
              {generi.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nome} ({g.quanti})
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-2 self-end py-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={filtri.soloConNota}
            onChange={(e) => cambia({ soloConNota: e.target.checked })}
            className="h-4 w-4 accent-projector"
          />
          Solo con recensione
        </label>
        {filtriAttivi(filtri) && (
          <button onClick={() => onChange(FILTRI_VUOTI)} className="btn-ghost self-end py-2 text-sm">
            Azzera filtri
          </button>
        )}
      </div>
    </div>
  )
}
