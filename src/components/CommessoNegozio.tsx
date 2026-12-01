import { useMemo, useState } from 'react'
import CopertinaCustodia from './CopertinaCustodia'
import { usePersistedState } from '../lib/usePersistedState'
import { chiaviViste, consiglia, pesiGeneri, TEMPI, type Umore, UMORI } from '../lib/commesso'
import type { Custodia } from '../lib/negozio'
import type { UserTitle } from '../lib/types'

// Il commesso della cineteca: quanto tempo hai, che voglia hai, e lui ti
// porge una custodia fra quelle sugli scaffali che non hai visto. Tre alla
// volta, ognuna col suo perché (vedi commesso.ts). Tempo e umore si ricordano.

const PER_VOLTA = 3

export default function CommessoNegozio({
  custodie,
  titoli,
  nomiGeneri,
  onPrendi,
}: {
  // Ciò che c'è sugli scaffali adesso (la scheda e la ricerca scelte).
  custodie: Custodia[]
  // L'archivio, per i gusti.
  titoli: UserTitle[]
  nomiGeneri: Map<number, string>
  onPrendi: (c: Custodia) => void
}) {
  const [minuti, setMinuti] = usePersistedState<number | null>('ciak:commesso-tempo', 120)
  const [umore, setUmore] = usePersistedState<Umore | null>('ciak:commesso-umore', null)
  // Più episodi di fila, o più film di una saga (vedi maratonaDi).
  const [maratona, setMaratona] = usePersistedState('ciak:commesso-maratona', false)
  const [giro, setGiro] = useState(0)
  const pesi = useMemo(() => pesiGeneri(titoli), [titoli])
  const giorno = new Date().toISOString().slice(0, 10)
  // Fra ciò che non hai visto, né qui né altrove (vedi chiaviViste).
  const viste = useMemo(() => chiaviViste(titoli), [titoli])
  const proposte = useMemo(() => consiglia(custodie, { minuti, umore, maratona }, pesi, { nomiGeneri, giorno, viste }), [custodie, minuti, umore, maratona, pesi, nomiGeneri, giorno, viste])
  const inizio = proposte.length > PER_VOLTA ? (giro * PER_VOLTA) % proposte.length : 0
  const mostrate = proposte.slice(inizio, inizio + PER_VOLTA)
  const tempo = TEMPI.find((t) => t.minuti === minuti)?.label.toLowerCase() ?? ''

  const chip = (scelto: boolean) =>
    `rounded-full px-3 py-1 text-sm transition ${scelto ? 'bg-projector text-theatre-950' : 'bg-theatre-800 text-zinc-300 hover:bg-theatre-700'}`

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm text-zinc-400">Quanto tempo hai?</legend>
        <div className="flex flex-wrap gap-2">
          {TEMPI.map((t) => (
            <button key={t.label} type="button" aria-pressed={minuti === t.minuti} className={chip(minuti === t.minuti)} onClick={() => (setMinuti(t.minuti), setGiro(0))}>
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-zinc-400">Che voglia hai?</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={umore === null} className={chip(umore === null)} onClick={() => (setUmore(null), setGiro(0))}>
            Qualsiasi
          </button>
          {UMORI.map((u) => (
            <button key={u.value} type="button" aria-pressed={umore === u.value} className={chip(umore === u.value)} onClick={() => (setUmore(u.value), setGiro(0))}>
              {u.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm text-zinc-400">Quanto?</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!maratona} className={chip(!maratona)} onClick={() => (setMaratona(false), setGiro(0))}>
            Una cosa sola
          </button>
          <button type="button" aria-pressed={maratona} className={chip(maratona)} onClick={() => (setMaratona(true), setGiro(0))}>
            🍿 Maratona
          </button>
        </div>
      </fieldset>

      {mostrate.length === 0 ? (
        <p role="status" className="text-sm text-zinc-400">
          {maratona
            ? `Per una maratona servono almeno due episodi di una serie, o due film di una saga, che stiano ${minuti !== null ? `in ${tempo}` : 'nella serata'}: prova con più tempo, o una cosa sola.`
            : minuti !== null
              ? `Fra i titoli che non hai visto non ne trovo che stiano in ${tempo}${umore ? ' con questa voglia' : ''}: prova con più tempo${umore ? ' o un’altra voglia' : ''}.`
              : 'Fra i titoli sugli scaffali non ne trovo da vedere con questa voglia: prova con un’altra.'}
        </p>
      ) : (
        <ul aria-label="Le proposte del commesso" className="space-y-3">
          {mostrate.map(({ custodia: c, perche }) => (
            <li key={c.id} className="flex items-center gap-3 rounded-lg bg-theatre-900/70 p-2">
              <span className="h-24 w-16 shrink-0 overflow-hidden rounded">
                <CopertinaCustodia custodia={c} misura="w185" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-zinc-100">
                  {c.titolo}
                  {c.anno && <span className="text-zinc-500"> · {c.anno.slice(0, 4)}</span>}
                </span>
                <span className="block text-xs text-zinc-400">{perche.join(' · ')}</span>
              </span>
              <button type="button" className="btn-primary px-3 py-1" onClick={() => onPrendi(c)} aria-label={`Portami «${c.titolo}»`}>
                Portamela
              </button>
            </li>
          ))}
        </ul>
      )}
      {proposte.length > PER_VOLTA && (
        <button type="button" className="text-sm text-projector hover:underline" onClick={() => setGiro((g) => g + 1)}>
          ↻ Altre proposte
        </button>
      )}
    </div>
  )
}
