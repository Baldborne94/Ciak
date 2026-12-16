import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { defaultRangeExtractor, useWindowVirtualizer, type Range } from '@tanstack/react-virtual'
import type { RigaVideoteca } from '../lib/videoteca'

interface Props {
  righe: RigaVideoteca[]
  children: (riga: RigaVideoteca) => ReactNode
}

const stile = 'rounded-2xl border border-theatre-800 bg-theatre-900/40'

export default function ElencoVideoteca({ righe, children }: Props) {
  // Per pochi risultati restano disponibili anche la ricerca nativa e la stampa integrale.
  if (righe.length <= 80) {
    return (
      <ul aria-label="Video della videoteca" className={`divide-y divide-theatre-800 ${stile}`}>
        {righe.map((riga) => <li key={riga.id}>{children(riga)}</li>)}
      </ul>
    )
  }
  return <ElencoVirtuale righe={righe}>{children}</ElencoVirtuale>
}

function ElencoVirtuale({ righe, children }: Props) {
  const lista = useRef<HTMLUListElement>(null)
  const [inizio, setInizio] = useState(0)
  const [focus, setFocus] = useState<string | null>(null)
  // Filtri, avvisi e intestazione possono spostare la lista senza uno scroll.
  useLayoutEffect(() => {
    const elemento = lista.current!
    const misura = () => setInizio(elemento.getBoundingClientRect().top + window.scrollY)
    misura()
    const osservatore = new ResizeObserver(misura)
    osservatore.observe(document.body)
    return () => osservatore.disconnect()
  }, [])

  // Se si scorre con la rotella, Tab deve poter proseguire dal controllo attivo.
  const indiceFocus = useMemo(() => focus === null ? -1 : righe.findIndex((r) => r.id === focus), [focus, righe])
  const intervallo = useCallback((range: Range) => {
    const indici = defaultRangeExtractor(range)
    if (indiceFocus < 0 || (indiceFocus > indici[0] && indiceFocus < indici[indici.length - 1])) return indici
    const altri = [indiceFocus - 1, indiceFocus, indiceFocus + 1].filter((i) => i >= 0 && i < range.count)
    return [...new Set([...indici, ...altri])].sort((a, b) => a - b)
  }, [indiceFocus])
  const chiave = useCallback((i: number) => righe[i].id, [righe])
  const virtuale = useWindowVirtualizer<HTMLLIElement>({
    count: righe.length,
    getItemKey: chiave,
    // Locandina da 56 px, 24 di spaziatura e un separatore. Le altezze reali
    // sostituiscono la stima anche quando una serie viene espansa.
    estimateSize: () => 81,
    scrollMargin: inizio,
    overscan: 6,
    rangeExtractor: intervallo,
  })

  return (
    <ul
      ref={lista}
      aria-label="Video della videoteca"
      className={`relative ${stile}`}
      style={{ height: virtuale.getTotalSize() }}
      onBlur={(e) => {
        // Fra blur e focus la riga di destinazione deve restare nel DOM.
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(null)
      }}
    >
      {virtuale.getVirtualItems().map(({ index, key, start }) => (
        <li key={key} ref={virtuale.measureElement} data-index={index}
          aria-posinset={index + 1} aria-setsize={righe.length}
          onFocus={() => setFocus(righe[index].id)}
          className={`absolute inset-x-0 top-0 border-theatre-800 ${index ? 'border-t' : ''}`}
          style={{ transform: `translateY(${start - inizio}px)` }}>
          {children(righe[index])}
        </li>
      ))}
    </ul>
  )
}
