import type { Passo } from '../lib/prontezzaCineteca'

// L'ingresso della Cineteca mentre il negozio si allestisce (vedi
// prontezzaCineteca.ts): l'insegna che si accende e i passi che mancano,
// invece di una sala che si monta pezzo per pezzo sotto gli occhi.
export default function IngressoCineteca({ passi }: { passi: Passo[] }) {
  const fatti = passi.filter((p) => p.fatto).length
  return (
    <div role="status" aria-live="polite" className="flex h-full flex-col items-center justify-center gap-6 bg-black px-4 text-center">
      <p className="ingresso-insegna font-display text-5xl tracking-[0.2em] text-projector sm:text-6xl">CINETECA</p>
      <div className="w-64 max-w-full">
        <div className="h-1 overflow-hidden rounded-full bg-theatre-800" aria-hidden="true">
          <div className="h-full rounded-full bg-projector transition-[width] duration-500 ease-out" style={{ width: `${Math.max(8, (fatti / passi.length) * 100)}%` }} />
        </div>
        <ul className="mt-4 space-y-1 text-left text-sm">
          {passi.map((p) => (
            <li key={p.nome} className={p.fatto ? 'text-zinc-300' : 'text-zinc-500'}>
              <span aria-hidden="true" className="mr-2 inline-block w-4">
                {p.fatto ? '✓' : '·'}
              </span>
              {p.nome}
              {p.fatto ? '' : '…'}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
