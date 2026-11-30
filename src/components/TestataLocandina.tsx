import type { CSSProperties, ReactNode } from 'react'
import { posterUrl } from '../lib/tmdb'
import { variabiliLocandina } from '../lib/coloriLocandina'
import { useColoriLocandina } from '../lib/useColoriLocandina'

// La testata della scheda di un titolo, con l'atmosfera della sua locandina:
// una sfumatura dei suoi colori dietro il contenuto e il bordo con l'alone del
// più vivo. Finché i colori non ci sono (o se non si possono leggere) resta
// la testata di sempre.
//
// `sfondo` è il fotogramma di fondo: sta sotto la sfumatura, il contenuto
// sopra. Niente overflow-hidden qui, così i menu delle azioni possono uscire:
// ogni strato si ritaglia da sé.
export default function TestataLocandina({
  posterPath,
  sfondo,
  children,
}: {
  posterPath: string | null
  sfondo?: ReactNode
  children: ReactNode
}) {
  // La copia più piccola che TMDB dà: per contare i colori basta e avanza.
  const colori = useColoriLocandina(posterUrl(posterPath, 'w185'))
  const stile: CSSProperties | undefined = colori
    ? ({
        ...variabiliLocandina(colori),
        borderColor: 'rgb(var(--locandina-accento) / 0.45)',
        boxShadow: '0 0 60px -18px rgb(var(--locandina-accento) / 0.55)',
      } as CSSProperties)
    : undefined

  return (
    <div
      className="relative rounded-2xl border border-theatre-800 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-700"
      style={stile}
    >
      {sfondo}
      {/* I colori sono già scuri abbastanza da reggere il testo chiaro
          (coloriLocandina: 7:1), quindi la sfumatura non toglie leggibilità. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-2xl motion-safe:transition-opacity motion-safe:duration-700 ${
          colori ? 'opacity-100' : 'opacity-0'
        }`}
        style={
          colori
            ? {
                backgroundImage:
                  'radial-gradient(ellipse at 15% 0%, rgb(var(--locandina-1) / 0.75), transparent 65%), ' +
                  'radial-gradient(ellipse at 100% 100%, rgb(var(--locandina-2) / 0.6), transparent 60%)',
              }
            : undefined
        }
      />
      {children}
    </div>
  )
}
