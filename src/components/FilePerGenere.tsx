import { useMemo } from 'react'
import { Locandina } from './GrigliaVideoteca'
import FilaScorrevole from './FilaScorrevole'
import { filePerGenere } from '../lib/vetrina'
import type { VoceGriglia } from '../lib/grigliaVideoteca'
import type { Custodia } from '../lib/negozio'

// La videoteca a file per genere, come la pagina «Film» di una piattaforma:
// «Azione», «Commedia»… ognuna una fila che scorre. È un modo di sfogliare,
// non un filtro: «Tutti» in fondo a una fila lunga apre il genere intero
// nella parete di locandine.
export default function FilePerGenere({
  voci,
  nomiGeneri,
  onApri,
  onTutti,
}: {
  voci: VoceGriglia[]
  nomiGeneri: Map<number, string>
  onApri: (c: Custodia) => void
  onTutti: (genere: number) => void
}) {
  const vocePer = useMemo(() => new Map(voci.map((v) => [v.custodia.id, v])), [voci])
  const file = useMemo(() => filePerGenere(voci.map((v) => v.custodia), nomiGeneri), [voci, nomiGeneri])
  return (
    <div className="space-y-7">
      {file.map((f) => (
        <section key={f.id ?? 'altro'} aria-label={f.nome}>
          <h3 className="mb-2 flex items-baseline gap-2 font-display text-xl tracking-wide text-zinc-100">
            {f.nome}
            <span className="font-sans text-sm tracking-normal text-zinc-500">{f.totale}</span>
          </h3>
          <FilaScorrevole etichetta={f.nome}>
            {f.custodie.map((c) => (
              <li key={c.id} className="w-36 shrink-0 snap-start sm:w-40">
                <Locandina voce={vocePer.get(c.id) as VoceGriglia} onApri={onApri} />
              </li>
            ))}
            {f.id !== null && f.totale > f.custodie.length && (
              <li className="flex w-36 shrink-0 snap-start sm:w-40">
                <button
                  type="button"
                  onClick={() => onTutti(f.id as number)}
                  aria-label={`${f.nome}: vedi tutti i ${f.totale} titoli`}
                  className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-1 rounded-xl border border-theatre-700 bg-theatre-900/60 text-sm text-zinc-300 transition hover:border-projector hover:text-projector"
                >
                  <span className="font-display text-3xl">+{f.totale - f.custodie.length}</span>
                  Vedi tutti →
                </button>
              </li>
            )}
          </FilaScorrevole>
        </section>
      ))}
    </div>
  )
}
