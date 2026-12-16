import { useState, type ReactNode } from 'react'

// Una saga della videoteca (Alien, Harry Potter…): una riga con la locandina
// della collezione e quanti film ci sono; aperta, i film in ordine di uscita.
// I film li disegna la pagina (`children`), uguali a quelli dell'elenco.
export default function SagaVideoteca({
  nome,
  poster,
  quanti,
  visti,
  anni,
  apertaSempre = false,
  aperta: controllata,
  onAperta,
  onCancella,
  cancellando = false,
  azioni,
  onMaratona,
  daSistemare = 0,
  parti = false,
  youtube = false,
  children,
}: {
  nome: string
  poster: string | null
  quanti: number
  visti: number
  anni: string | null // «1979–2017»
  // Mentre si cerca: la saga compare perché un suo film corrisponde, e
  // chiusa nasconderebbe proprio quello.
  apertaSempre?: boolean
  aperta?: boolean
  onAperta?: (aperta: boolean) => void
  // Tutta la saga cancellata dal disco (la pagina chiede conferma).
  onCancella?: () => void
  cancellando?: boolean
  // Altri comandi a saga aperta (per quelle fatte a mano: modificarla, la copertina).
  azioni?: ReactNode
  // «▶ Guarda di fila»: i film uno dopo l'altro, come gli episodi (vedi maratona.ts).
  onMaratona?: () => void
  // Quanti suoi film non sono riconosciuti o non hanno copertina: la saga
  // compariva fra i «da sistemare» senza dire quali (dentro hanno il ⚠).
  daSistemare?: number
  // Non una saga: un film solo in più file (le parti di Memories).
  parti?: boolean
  // Non una saga: una cartella di video di YouTube, da vedere come episodi.
  youtube?: boolean
  children: ReactNode
}) {
  const [apertaQui, setApertaQui] = useState(false)
  const espansa = controllata ?? apertaQui
  const aperta = apertaSempre || espansa
  const idElenco = `saga-${nome.replace(/\W+/g, '-')}`
  return (
    <>
      <button
        type="button"
        onClick={() => (onAperta ?? setApertaQui)(!espansa)}
        aria-expanded={aperta}
        aria-controls={idElenco}
        className="flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left transition hover:bg-theatre-800/60"
      >
        {poster ? (
          <img src={poster} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-14 w-10 shrink-0 items-center justify-center text-xl">
            🗂️
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-zinc-100">
            {nome} <span className="text-zinc-500">{aperta ? '▾' : '▸'}</span>
          </span>
          <span className="block truncate text-xs text-zinc-500">
            {youtube ? `YouTube · ${quanti} video` : parti ? `Film in ${quanti} parti` : `Saga · ${quanti} film`}
            {anni && ` · ${anni}`}
            {visti > 0 && ` · ${visti === quanti ? (parti ? 'visto tutto' : 'tutti visti') : parti ? `${visti} viste` : `${visti} visti`}`}
          </span>
          {daSistemare > 0 && (
            <span className="block truncate text-xs text-amber-400">
              ⚠ {daSistemare === 1 ? '1 film da sistemare' : `${daSistemare} film da sistemare`}: {aperta ? 'sono quelli col ⚠ qui sotto' : 'aprila per vedere quali'}
            </span>
          )}
        </span>
      </button>
      {aperta && (
        <div id={idElenco} className="border-t border-theatre-800 bg-theatre-950/40">
          {/* In cima, subito sotto il nome: in fondo, dopo 133 film Disney, non
              li trovava nessuno. */}
          {(azioni || onCancella || onMaratona) && (
            <div role="toolbar" aria-label={`Comandi di ${nome}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-theatre-800 px-4 py-2">
              {onMaratona && (
                <button
                  type="button"
                  onClick={onMaratona}
                  title={
                    parti ? 'Tutte le parti, una dopo l’altra' : youtube ? 'Dal video a cui eri arrivato, uno dopo l’altro, senza tornare all’elenco' : 'Dal film a cui eri arrivato, uno dopo l’altro, senza tornare all’elenco'
                  }
                  className="text-xs font-semibold text-projector transition hover:text-zinc-100"
                >
                  ▶ Guarda di fila
                </button>
              )}
              {azioni}
              {/* Solo a saga aperta: chiusa, un clic per sbaglio costerebbe troppo. */}
              {onCancella && (
                <button type="button" onClick={onCancella} disabled={cancellando} className="text-xs text-zinc-500 transition hover:text-red-400">
                  {cancellando ? 'Cancello…' : youtube ? '🗑 Cancella la cartella dal disco' : '🗑 Cancella la saga dal disco'}
                </button>
              )}
            </div>
          )}
          <ul aria-label={parti ? `Parti di ${nome}` : youtube ? `Video di ${nome}` : `Film di ${nome}`} className="divide-y divide-theatre-800 pl-6">
            {children}
          </ul>
        </div>
      )}
    </>
  )
}
