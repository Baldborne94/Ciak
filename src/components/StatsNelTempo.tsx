import type { ReactNode } from 'react'
import type { CountItem } from '../lib/stats'
import {
  differenze,
  fraseGenere,
  giornoDelMeseIt,
  numeroIt,
  percentuale,
  periodoIt,
  type ConfrontoAnni,
  type GiorniDiFila,
  type Periodo,
  type Scoperte,
  type StatsTempo,
  type Ultimamente,
} from '../lib/statsTempo'

// Le quattro sezioni «nel tempo» delle Statistiche: stanno qui e non nella
// pagina, che ha un tetto di righe. Ognuna tace quando non ha niente da dire,
// invece di mostrare un riquadro di zeri.

function Sezione({ id, titolo, nota, children }: { id: string; titolo: string; nota: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-theatre-800 bg-theatre-900/60 p-5">
      <h3 id={id} className="mb-1 font-display text-lg tracking-wide text-zinc-100">{titolo}</h3>
      <p className="mb-4 text-xs text-zinc-500">{nota}</p>
      {children}
    </section>
  )
}

const giorni = (n: number) => `${numeroIt(n)} ${n === 1 ? 'giorno' : 'giorni'}`

function Fila({ fila }: { fila: GiorniDiFila }) {
  const { record, attuale } = fila
  if (!record) return null
  const attualeERecord = attuale != null && attuale.dal === record.dal && attuale.al === record.al
  return (
    <Sezione id="stats-fila" titolo="🔥 I giorni di fila" nota="Giorni consecutivi con almeno una visione: dal diario e dagli episodi spuntati.">
      <div className="grid grid-cols-2 gap-3 text-center">
        <div>
          <p className="font-display text-3xl text-projector">{attuale ? attuale.giorni : 0}</p>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">giorni di fila adesso</p>
        </div>
        <div>
          <p className="font-display text-3xl text-zinc-300">{record.giorni}</p>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500">il record</p>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-zinc-500">
        {attualeERecord
          ? `Il record è questo: ${giorni(record.giorni)}, e continua. Basta una visione oggi per allungarlo.`
          : `Il record: ${giorni(record.giorni)}, ${periodoIt(record.dal, record.al)}.`}
        {!attuale && ' Ora la fila è ferma: ne comincia una nuova alla prossima visione.'}
      </p>
    </Sezione>
  )
}

const voto = (v: number | null) => (v == null ? '—' : numeroIt(Math.round(v * 10) / 10, 1))

function Confronto({ c }: { c: ConfrontoAnni }) {
  const righe: { etichetta: string; di: (p: Periodo) => string }[] = [
    { etichetta: 'Visioni', di: (p) => numeroIt(p.visioni) },
  ]
  if (c.quest.episodi > 0 || c.prima.episodi > 0) righe.push({ etichetta: 'Episodi', di: (p) => numeroIt(p.episodi) })
  if (c.quest.ore != null && c.prima.ore != null) righe.push({ etichetta: 'Ore', di: (p) => `${numeroIt(p.ore ?? 0)}h` })
  righe.push({ etichetta: 'Voto medio', di: (p) => voto(p.votoMedio) })
  const colore: Record<-1 | 0 | 1, string> = { 1: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10', 0: 'text-zinc-300 border-theatre-700 bg-theatre-950/40', [-1]: 'text-rose-300 border-rose-400/30 bg-rose-400/10' }

  return (
    <Sezione
      id="stats-confronto"
      titolo="⚖️ Rispetto all'anno prima"
      nota={`Dal 1° gennaio al ${giornoDelMeseIt(c.finoAl)}, in tutti e due gli anni: un anno a metà contro uno intero non direbbe niente.`}
    >
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wider text-zinc-500">
            <th className="pb-2 text-left font-normal"><span className="sr-only">Voce</span></th>
            <th className="pb-2 text-right font-normal">{c.prima.anno}</th>
            <th className="pb-2 text-right font-normal">{c.quest.anno}</th>
          </tr>
        </thead>
        <tbody>
          {righe.map((r) => (
            <tr key={r.etichetta} className="border-t border-theatre-800/60">
              <th scope="row" className="py-1.5 text-left font-normal text-zinc-400">{r.etichetta}</th>
              <td className="py-1.5 text-right text-zinc-400">{r.di(c.prima)}</td>
              <td className="py-1.5 text-right font-semibold text-projector">{r.di(c.quest)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Differenze">
        {differenze(c).map((d) => (
          <li key={d.voce} className={`rounded-full border px-3 py-1 text-sm ${colore[d.segno]}`}>{d.testo}</li>
        ))}
      </ul>
    </Sezione>
  )
}

function Nomi({ titolo, nomi }: { titolo: string; nomi: CountItem[] }) {
  if (nomi.length === 0) return null
  return (
    <div>
      <p className="mb-2 text-[11px] uppercase tracking-wider text-zinc-500">{titolo}</p>
      <ul className="space-y-1.5">
        {nomi.map((n) => (
          <li key={n.name} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-zinc-200" title={n.name}>{n.name}</span>
            <span className="shrink-0 text-xs text-zinc-500">{n.count === 1 ? '1 titolo' : `${n.count} titoli`}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ScoperteAnno({ s }: { s: Scoperte }) {
  if (s.registi.length === 0 && s.attori.length === 0) return null
  return (
    <Sezione
      id="stats-scoperte"
      titolo="✨ Scoperte"
      nota={`Registi e attori incontrati per la prima volta nel ${s.anno}: niente di loro nel tuo archivio prima di quest'anno.`}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Nomi titolo="Registi" nomi={s.registi} />
        <Nomi titolo="Attori (almeno due titoli)" nomi={s.attori} />
      </div>
    </Sezione>
  )
}

function Tendenze({ u }: { u: Ultimamente }) {
  const voci = [...u.su.map((m) => ({ m, verso: 'su' as const })), ...u.giu.map((m) => ({ m, verso: 'giu' as const }))]
  return (
    <Sezione
      id="stats-ultimamente"
      titolo="📈 Ultimamente"
      nota={`I generi degli ultimi tre mesi (${u.titoliRecenti} titoli) confrontati con quelli di tutto l'archivio.`}
    >
      {voci.length === 0 ? (
        <p className="text-sm text-zinc-300">Negli ultimi tre mesi i tuoi generi sono quelli di sempre: nessuno si stacca dal solito.</p>
      ) : (
        <ul className="space-y-3">
          {voci.map(({ m, verso }) => (
            <li key={m.genere}>
              <p className="text-sm text-zinc-200">
                {verso === 'su' ? '↗' : '↘'} {fraseGenere(m, verso)}
              </p>
              <p className="text-xs text-zinc-500">
                {percentuale(m.quotaRecente)} dei titoli recenti, di solito il {percentuale(m.quotaSolita)}.
              </p>
            </li>
          ))}
        </ul>
      )}
    </Sezione>
  )
}

export default function StatsNelTempo({ tempo }: { tempo: StatsTempo }) {
  return (
    <>
      <Fila fila={tempo.fila} />
      {tempo.confronto && <Confronto c={tempo.confronto} />}
      <ScoperteAnno s={tempo.scoperte} />
      {tempo.ultimamente && <Tendenze u={tempo.ultimamente} />}
    </>
  )
}
