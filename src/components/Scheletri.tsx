import type { ReactNode } from 'react'

// Mentre arrivano i dati, dove la forma di ciò che arriva è nota (una parete di
// locandine, le righe del diario) si mostra quella forma vuota invece di una
// rotella: l'occhio sa già dove guardare, e il contenuto vero «si posa» al suo
// posto invece di spuntare dal nulla. Le forme sono solo decorazione
// (`aria-hidden`): a chi usa un lettore di schermo dodici rettangoli grigi non
// dicono niente, gli basta UNA frase di stato, la stessa che diceva il Loader.

// Le colonne delle griglie vere, così le forme non «saltano» quando arrivano
// le locandine: quelle del catalogo (MediaGrid, SavedTitleCard) e quelle della
// videoteca (GrigliaVideoteca), che si ferma a sei.
export const GRIGLIA_CATALOGO =
  'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'
export const GRIGLIA_VIDEOTECA =
  'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

// Il contenitore: lo stato per chi non vede, le forme nascoste per chi le
// sentirebbe soltanto. `role="status"` è annunciato con garbo (non interrompe).
export function Scheletro({ etichetta = 'Caricamento in corso…', children }: { etichetta?: string; children: ReactNode }) {
  return (
    <div>
      <p role="status" className="sr-only">
        {etichetta}
      </p>
      <div aria-hidden="true" data-scheletro="">
        {children}
      </div>
    </div>
  )
}

// Un blocco che luccica: la classe sta in index.css (col freno per chi ha
// chiesto meno animazioni). Gli angoli li dà chi lo usa: un arrotondamento
// fisso in index.css vincerebbe sulle classi di Tailwind, che vengono prima.
function Blocco({ className }: { className: string }) {
  return <span className={`scheletro block ${className}`} />
}

export function FormaTestata() {
  return (
    <div className="mb-8 space-y-2">
      <Blocco className="h-3 w-24 rounded" />
      <Blocco className="h-9 w-64 max-w-full rounded-md" />
      <Blocco className="h-4 w-96 max-w-full rounded" />
    </div>
  )
}

export function FormaLocandine({
  quante = 12,
  griglia = GRIGLIA_CATALOGO,
  didascalia = true,
}: {
  quante?: number
  griglia?: string
  // Le card del catalogo hanno sotto titolo e anno; senza, solo la locandina.
  didascalia?: boolean
}) {
  return (
    <div className={griglia}>
      {Array.from({ length: quante }, (_, i) => (
        <div key={i}>
          <Blocco className="aspect-[2/3] w-full rounded-xl" />
          {didascalia && (
            <div className="mt-2 space-y-1.5">
              {/* Larghezze diverse: titoli tutti uguali sembrerebbero un motivo, non un elenco. */}
              <Blocco className={`h-3.5 rounded ${i % 3 === 0 ? 'w-2/3' : i % 3 === 1 ? 'w-4/5' : 'w-1/2'}`} />
              <Blocco className="h-3 w-1/3 rounded" />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function FormaRighe({ quante = 5, intestazione = false }: { quante?: number; intestazione?: boolean }) {
  return (
    <div>
      {intestazione && <Blocco className="mb-4 h-6 w-48 rounded-md" />}
      <div className="space-y-3">
        {Array.from({ length: quante }, (_, i) => (
          <div key={i} className="flex gap-4 rounded-xl border border-theatre-800 bg-theatre-900/60 p-3">
            <Blocco className="h-24 w-16 shrink-0 rounded-md" />
            <div className="flex-1 space-y-2 pt-1">
              <Blocco className={`h-4 rounded ${i % 2 === 0 ? 'w-1/2' : 'w-2/5'}`} />
              <Blocco className="h-3 w-1/4 rounded" />
              <Blocco className="h-3 w-3/4 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Le combinazioni più usate, pronte.
export function ScheletroLocandine({
  etichetta,
  testata = false,
  ...forma
}: { etichetta?: string; testata?: boolean } & Parameters<typeof FormaLocandine>[0]) {
  return (
    <Scheletro etichetta={etichetta}>
      {testata && <FormaTestata />}
      <FormaLocandine {...forma} />
    </Scheletro>
  )
}

export function ScheletroRighe({
  etichetta,
  testata = false,
  ...forma
}: { etichetta?: string; testata?: boolean } & Parameters<typeof FormaRighe>[0]) {
  return (
    <Scheletro etichetta={etichetta}>
      {testata && <FormaTestata />}
      <FormaRighe {...forma} />
    </Scheletro>
  )
}

export function ScheletroTestata({ etichetta }: { etichetta?: string }) {
  return (
    <Scheletro etichetta={etichetta}>
      <FormaTestata />
    </Scheletro>
  )
}
